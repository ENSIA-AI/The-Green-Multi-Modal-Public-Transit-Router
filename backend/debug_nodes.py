import pandas as pd
import os

base = os.path.dirname(os.path.abspath(__file__))
node_path = os.path.join(base, 'data/processed/nodes.csv')

if os.path.exists(node_path):
    df = pd.read_csv(node_path)
    print("Found nodes:")
    print(df[['id', 'name', 'mode']].head(10))
else:
    print(f"File not found: {node_path}")