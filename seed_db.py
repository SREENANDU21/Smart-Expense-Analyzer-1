import sqlite3
import random
from datetime import datetime, timedelta

conn = sqlite3.connect('expenses.db')
cursor = conn.cursor()

# Categories and matching descriptions
data_templates = [
    { 'category': 'Fuel', 'desc': ['Diesel for van', 'Petrol for car', 'Gas station'] },
    { 'category': 'Salary', 'desc': ['Driver payment', 'Helper wages', 'Manager salary'] },
    { 'category': 'Maintenance', 'desc': ['Tire change', 'Oil service', 'Vehicle washing'] },
    { 'category': 'Rent', 'desc': ['Warehouse rent', 'Office lease'] },
    { 'category': 'Utilities', 'desc': ['Electricity bill', 'Water bill', 'Internet connection'] },
    { 'category': 'Miscellaneous', 'desc': ['Office supplies', 'Tea and snacks', 'Courier service'] }
]

base_date = datetime.now()

# Insert 30 items for the past 6 months
for _ in range(30):
    days_back = random.randint(0, 180)
    date_str = (base_date - timedelta(days=days_back)).strftime('%Y-%m-%d')
    template = random.choice(data_templates)
    desc = random.choice(template['desc'])
    
    # Random amount based on category
    if template['category'] == 'Rent':
        amount = random.randint(10000, 25000)
    elif template['category'] == 'Salary':
        amount = random.randint(5000, 15000)
    elif template['category'] == 'Fuel':
        amount = random.randint(500, 4000)
    else:
        amount = random.randint(100, 2000)
        
    cursor.execute('''
        INSERT INTO expenses (date, amount, category, description)
        VALUES (?, ?, ?, ?)
    ''', (date_str, amount, template['category'], desc))

conn.commit()
conn.close()
print("Database seeded with sample data.")
