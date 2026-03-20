const express = require('express');
const session = require('express-session');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

const app = express();
const PORT = process.env.PORT || 3000;
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'admin123'; // Cambia questa password in produzione

// Configurazione base
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));

// Configurazione Sessione Area Riservata
app.use(session({
    secret: 'vetrina-segreto-super-sicuro-xg29',
    resave: false,
    saveUninitialized: false,
    cookie: { 
        secure: process.env.NODE_ENV === 'production', 
        maxAge: 24 * 60 * 60 * 1000 // 24 ore
    }
}));

// Middleware di protezione API e Pagine Admin
const requireAuth = (req, res, next) => {
    if (req.session && req.session.isAuthenticated) {
        next();
    } else {
        res.status(401).json({ error: 'Non autorizzato' });
    }
};

// Configurazione upload file (immagini)
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        const uploadDir = path.join(__dirname, 'public', 'uploads');
        if (!fs.existsSync(uploadDir)) {
            fs.mkdirSync(uploadDir, { recursive: true });
        }
        cb(null, uploadDir);
    },
    filename: (req, file, cb) => {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        cb(null, 'img-' + uniqueSuffix + path.extname(file.originalname));
    }
});
const upload = multer({ storage: storage });

// Database Json semplice
const productsFile = path.join(__dirname, 'products.json');
const getProducts = () => {
    if (!fs.existsSync(productsFile)) return [];
    const data = fs.readFileSync(productsFile, 'utf8');
    try { return JSON.parse(data); } catch(e) { return []; }
};
const saveProducts = (products) => {
    fs.writeFileSync(productsFile, JSON.stringify(products, null, 2), 'utf8');
};

// ==========================================
// API ROUTES
// ==========================================

// Auth API
app.post('/api/login', (req, res) => {
    const { password } = req.body;
    if (password === ADMIN_PASSWORD) {
        req.session.isAuthenticated = true;
        res.json({ success: true, message: 'Login effettuato con successo' });
    } else {
        res.status(401).json({ success: false, message: 'Password errata' });
    }
});

app.post('/api/logout', (req, res) => {
    req.session.destroy();
    res.json({ success: true });
});

app.get('/api/check-auth', (req, res) => {
    res.json({ isAuthenticated: !!(req.session && req.session.isAuthenticated) });
});

// Products API
app.get('/api/products', (req, res) => {
    res.json(getProducts());
});

app.post('/api/products', requireAuth, upload.single('image'), (req, res) => {
    const products = getProducts();
    
    // Parsing dei dati inviati dal form
    const newProduct = {
        id: Date.now().toString(),
        name: req.body.name,
        category: req.body.category,
        status: req.body.status,
        statusLabel: req.body.statusLabel || (req.body.status === 'avail' ? 'Disponibile' : req.body.status === 'sold' ? 'Venduta' : 'Riservata'),
        bg: req.body.bg || "linear-gradient(155deg,#f5efe4,#e6d8c0)", // Default background info
        accentBg: req.body.accentBg || "rgba(196,160,96,.06)",
        desc: req.body.desc,
        specs: JSON.parse(req.body.specs || "[]"), // Aspettiamo un array JSON di specifiche
        tags: (req.body.tags || "").split(",").map(t => t.trim()).filter(Boolean),
        // Se c'è un'immagine, usiamo la sua URL (es. /uploads/nome.jpg). Altrimenti, stringa vuota o SVG di default
        imageUrl: req.file ? `/uploads/${req.file.filename}` : null
    };

    // Aggiungi in cima alla lista
    products.unshift(newProduct);
    saveProducts(products);

    res.json({ success: true, product: newProduct });
});

app.delete('/api/products/:id', requireAuth, (req, res) => {
    let products = getProducts();
    products = products.filter(p => p.id !== req.params.id);
    saveProducts(products);
    res.json({ success: true });
});

app.listen(PORT, () => {
    console.log(`🚀 Server in esecuzione su http://localhost:${PORT}`);
    console.log(`Area Admin: http://localhost:${PORT}/admin.html`);
});
