import pandas as pd
from pymongo import MongoClient
from sklearn.ensemble import IsolationForest

db = MongoClient().securechat

mongo_data = pd.DataFrame(list(db.behavior.find()))
mongo_features = mongo_data[['msgRate','contactCount']]

external = pd.read_csv("external_dataset.csv")
external_features = external[['msgRate','contactCount']]

X = pd.concat([mongo_features, external_features])

model = IsolationForest(contamination=0.1)
model.fit(X)

print("Model trained on hybrid dataset")
