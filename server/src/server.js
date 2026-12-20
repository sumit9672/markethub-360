const path = require('path');
const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');
const connectDB = require('./config/db');
const authRoutes = require('./routes/authRoutes');
const dashboardRoutes = require('./routes/dashboardRoutes');
const startSyncCron = require('./jobs/syncCron');

dotenv.config({ path: path.resolve(__dirname, '../../.env') });
dotenv.config(); // server/.env साठी
connectDB();

const app = express();

// Middleware
app.use(
  cors({
    origin: process.env.CLIENT_URL || 'http://localhost:5173',
    credentials: true,
  })
);
app.use(express.json());

// Routes
app.use('/api/leads', require('./routes/leadRoutes'));
app.use('/api/auth', authRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/integrations', require('./routes/integrationRoutes'));

// Health Check Route
app.get('/api/health', (req, res) => {
  res.json({
    status: 'OK',
    message: 'MarketHub 360 API is running',
    mockMode: process.env.USE_MOCK_DATA === 'true',
  });
});

// Serve Frontend Static Build (404 Handler च्या वर!)
// टीप: जर तुझ्या frontend फोल्डरचे नाव 'frontend' असेल तर '../frontend/dist' कर
const clientBuildPath = path.join(__dirname, '../../client/dist');
app.use(express.static(clientBuildPath));

app.get('*', (req, res) => {
  res.sendFile(path.join(clientBuildPath, 'index.html'));
});

// 404 Handler (आता फक्त चुकीच्या /api/... रूटसाठी)
app.use((req, res) => {
  res.status(404).json({ message: 'Route not found' });
});

// Global Error Handler
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(err.status || 500).json({
    message: err.message || 'Internal Server Error',
  });
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});