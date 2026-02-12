import pandas as pd
import numpy as np
from sentence_transformers import SentenceTransformer
from sklearn.cluster import KMeans
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics import pairwise_distances_argmin_min
import re

# ==========================================
# 1. CONFIGURATION
# ==========================================
FILE_PATH = 'rubric_evals_long_cleaned.csv'
NUM_CLUSTERS = 8  # Adjust this based on how many "themes" you expect


def semantic_cluster_analysis(file_path):
    print(f"Loading data from {file_path}...")
    try:
        df = pd.read_csv(file_path)
    except FileNotFoundError:
        print("File not found.")
        return

    # ==========================================
    # 2. GENERATE EMBEDDINGS
    # ==========================================
    # We only embed UNIQUE criteria to save time and avoid weighting bias
    unique_criteria = df['criterion_clean'].dropna().unique()
    print(f"Generating embeddings for {len(unique_criteria)} unique criteria...")

    # Load a small, fast, high-quality model
    model = SentenceTransformer('all-MiniLM-L6-v2')
    embeddings = model.encode(unique_criteria)

    # ==========================================
    # 3. CLUSTERING (K-MEANS)
    # ==========================================
    print(f"Clustering into {NUM_CLUSTERS} themes...")
    kmeans = KMeans(n_clusters=NUM_CLUSTERS, random_state=42, n_init=10)
    kmeans.fit(embeddings)

    # Map clusters back to the text
    cluster_map = dict(zip(unique_criteria, kmeans.labels_))
    df['Cluster_ID'] = df['criterion_clean'].map(cluster_map)

    # ==========================================
    # 4. LABELING & KEYWORD EXTRACTION
    # ==========================================
    print("\n--- CLUSTER THEMES DETECTED ---")

    # Helper to get closest text to the cluster center (Representative Example)
    closest, _ = pairwise_distances_argmin_min(kmeans.cluster_centers_, embeddings)

    cluster_details = []

    for i in range(NUM_CLUSTERS):
        # Get all text in this cluster
        cluster_texts = unique_criteria[kmeans.labels_ == i]

        # 1. Find Representative Criterion (Center of Cluster)
        rep_text = unique_criteria[closest[i]]

        # 2. Extract Top Keywords (TF-IDF)
        # We treat all text in the cluster as one "document" to find what makes it unique
        vectorizer = TfidfVectorizer(stop_words='english', max_features=5)
        try:
            tfidf_matrix = vectorizer.fit_transform(cluster_texts)
            keywords = vectorizer.get_feature_names_out()
        except ValueError:
            keywords = ["(insufficient data)"]

        print(f"\nCluster {i}: [{', '.join(keywords)}]")
        print(f"   Rep: \"{rep_text[:100]}...\"")

        cluster_details.append({
            'Cluster_ID': i,
            'Keywords': ', '.join(keywords),
            'Representative': rep_text
        })

    # ==========================================
    # 5. FAILURE ANALYSIS BY CLUSTER
    # ==========================================
    # Now we see which of these semantic clusters is actually breaking the models

    summary = df.groupby('Cluster_ID').agg(
        Failure_Count=('fail', 'sum'),
        Total_Checks=('fail', 'count'),
        Total_Severity=('severity', 'sum')
    )

    # Merge with our keyword labels for a readable report
    labels_df = pd.DataFrame(cluster_details)
    summary = summary.merge(labels_df, on='Cluster_ID')

    summary['Failure_Rate'] = (summary['Failure_Count'] / summary['Total_Checks'] * 100).round(1).astype(str) + '%'

    print("\n--- FAILURE ANALYSIS BY SEMANTIC THEME ---")
    # Reorder columns for readability
    cols = ['Keywords', 'Representative', 'Failure_Rate', 'Total_Severity', 'Failure_Count']
    print(summary[cols].sort_values('Total_Severity', ascending=False).to_string())

    # Save for human labeling
    summary.to_csv("semantic_rubric_analysis.csv")
    print("\nSaved detailed analysis to 'semantic_rubric_analysis.csv'")


if __name__ == "__main__":
    semantic_cluster_analysis(FILE_PATH)
