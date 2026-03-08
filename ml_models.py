import pandas as pd
import numpy as np
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.naive_bayes import MultinomialNB
from sklearn.linear_model import LinearRegression
import sqlite3
import datetime

# Dummy training data for initial AI classification
dummy_data = [
    ("Diesel for van", "Fuel"),
    ("Petrol", "Fuel"),
    ("Driver payment", "Salary"),
    ("Employee wages", "Salary"),
    ("Paid staff", "Salary"),
    ("Tire repair", "Maintenance"),
    ("Oil change", "Maintenance"),
    ("Car service", "Maintenance"),
    ("Office rent", "Rent"),
    ("Building lease", "Rent"),
    ("Electricity bill", "Utilities"),
    ("Water tax", "Utilities"),
    ("Internet bill", "Utilities"),
    ("Bought office supplies", "Miscellaneous"),
    ("Tea and snacks", "Miscellaneous")
]

vectorizer = TfidfVectorizer()
classifier = MultinomialNB()

# Initialize with dummy data
X_dummy = [item[0] for item in dummy_data]
y_dummy = [item[1] for item in dummy_data]
X_train_vectorized = vectorizer.fit_transform(X_dummy)
classifier.fit(X_train_vectorized, y_dummy)

def predict_category(description):
    X_test = vectorizer.transform([description])
    return classifier.predict(X_test)[0]

# Retrain model with DB data
def retrain_classification_model():
    conn = sqlite3.connect('expenses.db')
    df = pd.read_sql_query("SELECT description, category FROM expenses", conn)
    conn.close()
    
    if len(df) > 5: # Only retrain if there's sufficient real data, otherwise keep dummy
        global vectorizer, classifier
        X_train_vectorized = vectorizer.fit_transform(df['description'])
        classifier.fit(X_train_vectorized, df['category'])

def predict_next_month_expense():
    conn = sqlite3.connect('expenses.db')
    df = pd.read_sql_query("SELECT date, amount FROM expenses", conn)
    conn.close()
    
    if df.empty:
        return 0.0

    df['date'] = pd.to_datetime(df['date'])
    df['month_year'] = df['date'].dt.to_period('M')
    
    monthly_data = df.groupby('month_year')['amount'].sum().reset_index()
    monthly_data['month_index'] = range(1, len(monthly_data) + 1)
    
    if len(monthly_data) < 2:
        return monthly_data['amount'].mean() # Not enough data for LR
        
    X = monthly_data[['month_index']]
    y = monthly_data['amount']
    
    model = LinearRegression()
    model.fit(X, y)
    
    next_month_index = pd.DataFrame({'month_index': [len(monthly_data) + 1]})
    predicted_amount = model.predict(next_month_index)[0]
    
    return max(0, predicted_amount) # Ensure no negative prediction
