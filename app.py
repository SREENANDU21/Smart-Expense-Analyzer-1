from flask import Flask, render_template, request, jsonify
import sqlite3
from database import init_db
from ml_models import predict_category, predict_next_month_expense, retrain_classification_model
import pandas as pd
from datetime import datetime

app = Flask(__name__)

# Initialize the DB when starting the app
init_db()

def get_db_connection():
    conn = sqlite3.connect('expenses.db')
    conn.row_factory = sqlite3.Row
    return conn

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/expenses', methods=['GET', 'POST'])
def handle_expenses():
    if request.method == 'POST':
        data = request.json
        date = data['date']
        amount = data['amount']
        category = data['category']
        description = data['description']

        conn = get_db_connection()
        conn.execute('INSERT INTO expenses (date, amount, category, description) VALUES (?, ?, ?, ?)',
                     (date, amount, category, description))
        conn.commit()
        conn.close()
        
        # In a real scenario, you could trigger model retraining asynchronously.
        # retrain_classification_model()

        return jsonify({'message': 'Expense added successfully'}), 201

    if request.method == 'GET':
        conn = get_db_connection()
        expenses = conn.execute('SELECT * FROM expenses ORDER BY date DESC').fetchall()
        conn.close()
        return jsonify([dict(row) for row in expenses])

@app.route('/api/predict_category', methods=['POST'])
def api_predict_category():
    data = request.json
    description = data.get('description', '')
    category = predict_category(description)
    return jsonify({'category': category})

@app.route('/api/analytics', methods=['GET'])
def get_analytics():
    conn = get_db_connection()
    df = pd.read_sql_query("SELECT * FROM expenses", conn)
    conn.close()

    if df.empty:
        return jsonify({
            'total_monthly': 0,
            'category_breakdown': {},
            'highest_category': 'None'
        })
    
    # Get current month data
    current_month_str = datetime.now().strftime('%Y-%m')
    df['date'] = pd.to_datetime(df['date'])
    current_month_df = df[df['date'].dt.strftime('%Y-%m') == current_month_str]
    
    total_monthly = current_month_df['amount'].sum()
    
    if not current_month_df.empty:
        category_breakdown = current_month_df.groupby('category')['amount'].sum().to_dict()
        highest_category = max(category_breakdown, key=category_breakdown.get)
    else:
        category_breakdown = {}
        highest_category = 'None'

    return jsonify({
        'total_monthly': total_monthly,
        'category_breakdown': category_breakdown,
        'highest_category': highest_category
    })

@app.route('/api/predict_expense', methods=['GET'])
def api_predict_expense():
    predicted = predict_next_month_expense()
    return jsonify({'expected_expense': predicted})

@app.route('/api/alerts', methods=['GET'])
def get_alerts():
    alerts = []
    conn = get_db_connection()
    df = pd.read_sql_query("SELECT * FROM expenses", conn)
    conn.close()

    if df.empty:
         return jsonify({'alerts': alerts})

    df['date'] = pd.to_datetime(df['date'])
    current_month_str = datetime.now().strftime('%Y-%m')
    current_month_df = df[df['date'].dt.strftime('%Y-%m') == current_month_str]
    
    category_totals = current_month_df.groupby('category')['amount'].sum().to_dict()
    
    for category, total in category_totals.items():
        if category == 'Fuel' and total > 5000:
            alerts.append(f"⚠ Fuel spending is unusually high (₹{total}) this month.")
        if category == 'Maintenance' and total > 3000:
            alerts.append(f"⚠ Maintenance cost is high (₹{total}).")
            
    # AI prediction alert
    predicted = predict_next_month_expense()
    total_monthly = current_month_df['amount'].sum()
    
    if predicted > total_monthly * 1.5 and total_monthly > 0:
         alerts.append(f"🧠 AI Alert: Expected expenses next month (₹{predicted:.2f}) are significantly higher than this month.")

    return jsonify({'alerts': alerts[:3]})

if __name__ == '__main__':
    app.run(debug=True, port=5000)
