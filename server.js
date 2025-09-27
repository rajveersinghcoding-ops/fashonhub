const express = require('express');
const bodyParser = require('body-parser');
const sqlite3 = require('sqlite3').verbose();
const cors = require('cors');
const path = require('path');

const app = express();
const port = 3000;

// Middleware
app.use(bodyParser.json());
app.use(cors());
app.use(express.static(path.join(__dirname, 'public')));

// Initialize database
const db = new sqlite3.Database('./fashionhub.db');

// Create tables
db.serialize(() => {
    // Products table
    db.run(`CREATE TABLE IF NOT EXISTS products (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        price REAL NOT NULL,
        category TEXT NOT NULL,
        image TEXT NOT NULL,
        description TEXT,
        sizes TEXT
    )`);
    
    // Orders table
    db.run(`CREATE TABLE IF NOT EXISTS orders (
        id TEXT PRIMARY KEY,
        date TEXT NOT NULL,
        customer_name TEXT NOT NULL,
        customer_email TEXT NOT NULL,
        customer_address TEXT NOT NULL,
        customer_city TEXT NOT NULL,
        customer_state TEXT NOT NULL,
        customer_zip TEXT NOT NULL,
        items TEXT NOT NULL,
        subtotal REAL NOT NULL,
        shipping REAL NOT NULL,
        tax REAL NOT NULL,
        total REAL NOT NULL,
        status TEXT NOT NULL
    )`);
    
    // Users table for admin
    db.run(`CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        username TEXT NOT NULL UNIQUE,
        password TEXT NOT NULL,
        role TEXT NOT NULL
    )`);
    
    // Create admin user if not exists
    db.get("SELECT * FROM users WHERE username = 'admin'", (err, row) => {
        if (!row) {
            db.run("INSERT INTO users (username, password, role) VALUES ('admin', 'admin123', 'admin')");
        }
    });
});

// API Routes

// Get all products
app.get('/api/products', (req, res) => {
    db.all("SELECT * FROM products", (err, rows) => {
        if (err) {
            res.status(500).json({ error: err.message });
            return;
        }
        res.json(rows);
    });
});

// Get product by ID
app.get('/api/products/:id', (req, res) => {
    const id = req.params.id;
    db.get("SELECT * FROM products WHERE id = ?", [id], (err, row) => {
        if (err) {
            res.status(500).json({ error: err.message });
            return;
        }
        if (!row) {
            res.status(404).json({ error: 'Product not found' });
            return;
        }
        res.json(row);
    });
});

// Add product (admin only)
app.post('/api/products', (req, res) => {
    const { name, price, category, image, description, sizes } = req.body;
    
    if (!name || !price || !category || !image) {
        res.status(400).json({ error: 'Missing required fields' });
        return;
    }
    
    db.run(
        "INSERT INTO products (name, price, category, image, description, sizes) VALUES (?, ?, ?, ?, ?, ?)",
        [name, price, category, image, description, JSON.stringify(sizes || [])],
        function(err) {
            if (err) {
                res.status(500).json({ error: err.message });
                return;
            }
            res.json({ id: this.lastID });
        }
    );
});

// Update product (admin only)
app.put('/api/products/:id', (req, res) => {
    const id = req.params.id;
    const { name, price, category, image, description, sizes } = req.body;
    
    if (!name || !price || !category || !image) {
        res.status(400).json({ error: 'Missing required fields' });
        return;
    }
    
    db.run(
        "UPDATE products SET name = ?, price = ?, category = ?, image = ?, description = ?, sizes = ? WHERE id = ?",
        [name, price, category, image, description, JSON.stringify(sizes || []), id],
        function(err) {
            if (err) {
                res.status(500).json({ error: err.message });
                return;
            }
            if (this.changes === 0) {
                res.status(404).json({ error: 'Product not found' });
                return;
            }
            res.json({ message: 'Product updated successfully' });
        }
    );
});

// Delete product (admin only)
app.delete('/api/products/:id', (req, res) => {
    const id = req.params.id;
    
    db.run("DELETE FROM products WHERE id = ?", [id], function(err) {
        if (err) {
            res.status(500).json({ error: err.message });
            return;
        }
        if (this.changes === 0) {
            res.status(404).json({ error: 'Product not found' });
            return;
        }
        res.json({ message: 'Product deleted successfully' });
    });
});

// Get all orders (admin only)
app.get('/api/orders', (req, res) => {
    db.all("SELECT * FROM orders ORDER BY date DESC", (err, rows) => {
        if (err) {
            res.status(500).json({ error: err.message });
            return;
        }
        res.json(rows);
    });
});

// Create order
app.post('/api/orders', (req, res) => {
    const { id, date, customer_name, customer_email, customer_address, customer_city, customer_state, customer_zip, items, subtotal, shipping, tax, total, status } = req.body;
    
    if (!id || !date || !customer_name || !customer_email || !customer_address || !items || subtotal === undefined || shipping === undefined || tax === undefined || total === undefined || !status) {
        res.status(400).json({ error: 'Missing required fields' });
        return;
    }
    
    db.run(
        "INSERT INTO orders (id, date, customer_name, customer_email, customer_address, customer_city, customer_state, customer_zip, items, subtotal, shipping, tax, total, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
        [id, date, customer_name, customer_email, customer_address, customer_city, customer_state, customer_zip, JSON.stringify(items), subtotal, shipping, tax, total, status],
        function(err) {
            if (err) {
                res.status(500).json({ error: err.message });
                return;
            }
            res.json({ message: 'Order created successfully' });
        }
    );
});

// Admin login
app.post('/api/admin/login', (req, res) => {
    const { username, password } = req.body;
    
    if (!username || !password) {
        res.status(400).json({ error: 'Missing username or password' });
        return;
    }
    
    db.get("SELECT * FROM users WHERE username = ? AND password = ? AND role = 'admin'", [username, password], (err, row) => {
        if (err) {
            res.status(500).json({ error: err.message });
            return;
        }
        if (!row) {
            res.status(401).json({ error: 'Invalid credentials' });
            return;
        }
        res.json({ message: 'Login successful' });
    });
});

// Start server
app.listen(port, () => {
    console.log(`Server running at http://localhost:${port}`);
});