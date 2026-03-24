require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const path = require('path');

const app = express();

// Middleware
app.use(cors());
app.use(express.json({ extended: false }));

// Serve static assets (Frontend)
app.use(express.static(path.join(__dirname, '../public')));

// DB Configuration
const db = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/pagecraft';

// Connect to MongoDB
mongoose
  .connect(db)
  .then(() => console.log('MongoDB Connected...'))
  .catch((err) => console.log('MongoDB connection error. Please ensure MongoDB is running: ', err.message));

// Define Routes
app.use('/api/auth', require('./routes/auth'));
app.use('/api/user', require('./routes/user'));
app.use('/api/payment', require('./routes/payment'));

// Any route that doesn't match API returns the index.html
app.get('*', (req, res) => {
  res.sendFile(path.resolve(__dirname, '../public', 'index.html'));
});

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => console.log(`Server started on port ${PORT}`));
