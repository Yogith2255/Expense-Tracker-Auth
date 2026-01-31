from flask import Flask, render_template, request, redirect, url_for, flash, session, jsonify
import sqlite3
from werkzeug.security import generate_password_hash, check_password_hash

app = Flask(__name__)
app.secret_key = 'super_secret_key_change_this'

def get_db_connection():
    conn = sqlite3.connect('users.db')
    conn.row_factory = sqlite3.Row
    return conn

# Initialize Database
with get_db_connection() as conn:
    conn.execute('''CREATE TABLE IF NOT EXISTS users 
                 (id INTEGER PRIMARY KEY AUTOINCREMENT, 
                  username TEXT UNIQUE, email TEXT UNIQUE, 
                  phone TEXT UNIQUE, password TEXT)''')
    conn.execute('''CREATE TABLE IF NOT EXISTS expenses 
                 (id INTEGER PRIMARY KEY AUTOINCREMENT, 
                  user_id INTEGER, amount REAL, 
                  category TEXT, date TEXT,
                  FOREIGN KEY(user_id) REFERENCES users(id))''')

@app.route('/')
def auth_page():
    return render_template('auth.html')

@app.route('/signup', methods=['POST'])
def signup():
    username = request.form.get('username')
    email = request.form.get('email')
    phone = request.form.get('phone')
    password = generate_password_hash(request.form.get('password'))

    try:
        with get_db_connection() as db:
            # Attempt to create the user
            cursor = db.execute(
                'INSERT INTO users (username, email, phone, password) VALUES (?, ?, ?, ?)',
                (username, email, phone, password)
            )
            db.commit()
            
            # Auto-login: Get the new user's ID and set session
            new_user_id = cursor.lastrowid
            session['user_id'] = new_user_id
            session['username'] = username
            
        return redirect(url_for('dashboard'))
        
    except sqlite3.IntegrityError:
        # Simplified error message as requested
        flash("account already exists") 
        return redirect(url_for('auth_page'))

@app.route('/login', methods=['POST'])
def login():
    identifier = request.form.get('identifier')
    password = request.form.get('password')
    
    db = get_db_connection()
    user = db.execute('SELECT * FROM users WHERE username=? OR email=? OR phone=?', 
                      (identifier, identifier, identifier)).fetchone()

    if user and check_password_hash(user['password'], password):
        session['user_id'] = user['id']
        session['username'] = user['username']
        return redirect(url_for('dashboard'))
    
    flash("Invalid credentials!")
    return redirect(url_for('auth_page'))

@app.route('/dashboard')
def dashboard():
    if 'user_id' not in session:
        return redirect(url_for('auth_page'))
    return render_template('index.html', username=session['username'])

@app.route('/logout')
def logout():
    session.clear()
    return redirect(url_for('auth_page'))

# --- API ROUTES FOR EXPENSES ---

@app.route('/api/expenses', methods=['GET'])
def get_expenses():
    if 'user_id' not in session: return jsonify([]), 401
    db = get_db_connection()
    rows = db.execute('SELECT id, amount, category, date FROM expenses WHERE user_id = ?', 
                      (session['user_id'],)).fetchall()
    return jsonify([dict(row) for row in rows])

@app.route('/api/expenses', methods=['POST'])
def add_expense():
    if 'user_id' not in session: return jsonify({"error": "Unauthorized"}), 401
    data = request.json
    with get_db_connection() as db:
        db.execute('INSERT INTO expenses (user_id, amount, category, date) VALUES (?, ?, ?, ?)',
                   (session['user_id'], data['amount'], data['category'], data['date']))
        db.commit()
    return jsonify({"status": "success"})

@app.route('/api/expenses/<int:expense_id>', methods=['DELETE'])
def delete_expense(expense_id):
    if 'user_id' not in session: return jsonify({"error": "Unauthorized"}), 401
    with get_db_connection() as db:
        db.execute('DELETE FROM expenses WHERE id = ? AND user_id = ?', (expense_id, session['user_id']))
        db.commit()
    return jsonify({"status": "deleted"})

if __name__ == '__main__':
    app.run(debug=True)