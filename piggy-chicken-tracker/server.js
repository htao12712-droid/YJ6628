const express = require('express');
const cors = require('cors');
const axios = require('axios');
const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'dist')));

const db = new sqlite3.Database('./piggy_chicken.db');

db.serialize(() => {
  db.run(`CREATE TABLE IF NOT EXISTS positions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    fund_code TEXT NOT NULL,
    fund_name TEXT,
    shares REAL NOT NULL,
    cost_price REAL NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS fund_history (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    fund_code TEXT NOT NULL,
    fund_name TEXT,
    unit_value REAL,
    day_value REAL,
    total_value REAL,
    earnings REAL,
    earnings_rate REAL,
    date DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS favorites (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    fund_code TEXT NOT NULL UNIQUE,
    fund_name TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);
});

async function getFundDataFromEfund(fundCode) {
  try {
    const url = `https://fundgz.1234567.com.cn/js/${fundCode}.js`;
    const response = await axios.get(url);
    
    const data = response.data.match(/jsonpgz\((.+)\)/);
    if (!data || !data[1]) {
      throw new Error('无法解析数据');
    }
    
    const fundData = JSON.parse(data[1]);
    return fundData;
  } catch (error) {
    console.error('获取基金数据失败:', fundCode, error.message);
    return null;
  }
}

app.get('/api/fund/:code', async (req, res) => {
  try {
    const { code } = req.params;
    const fundData = await getFundDataFromEfund(code);
    
    if (!fundData) {
      return res.status(404).json({ error: '无法获取基金数据' });
    }
    
    res.json({
      code: fundData.fundcode,
      name: fundData.name,
      unitValue: parseFloat(fundData.gsz),
      dayValue: parseFloat(fundData.gszzl),
      netValue: fundData.dwjz,
      netDate: fundData.gztime
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/positions', (req, res) => {
  const { fund_code, fund_name, shares, cost_price } = req.body;
  
  const stmt = db.prepare(`INSERT INTO positions (fund_code, fund_name, shares, cost_price)
    VALUES (?, ?, ?, ?)`);
  
  stmt.run(fund_code, fund_name, shares, cost_price, function(err) {
    if (err) {
      res.status(400).json({ error: err.message });
      return;
    }
    
    res.json({ id: this.lastID, fund_code, fund_name, shares, cost_price });
  });
  stmt.finalize();
});

app.get('/api/positions', (req, res) => {
  db.all('SELECT * FROM positions ORDER BY created_at DESC', [], (err, rows) => {
    if (err) {
      res.status(500).json({ error: err.message });
      return;
    }
    res.json(rows);
  });
});

app.put('/api/positions/:id', (req, res) => {
  const { id } = req.params;
  const { shares, cost_price } = req.body;
  
  db.run(`UPDATE positions SET shares = ?, cost_price = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
    [shares, cost_price, id], function(err) {
      if (err) {
        res.status(400).json({ error: err.message });
        return;
      }
      res.json({ success: true });
    });
});

app.delete('/api/positions/:id', (req, res) => {
  const { id } = req.params;
  db.run('DELETE FROM positions WHERE id = ?', [id], function(err) {
    if (err) {
      res.status(500).json({ error: err.message });
      return;
    }
    res.json({ success: true });
  });
});

app.post('/api/favorites', (req, res) => {
  const { fund_code, fund_name } = req.body;
  
  db.run(`INSERT INTO favorites (fund_code, fund_name) VALUES (?, ?)
    ON CONFLICT(fund_code) DO NOTHING`, [fund_code, fund_name], function(err) {
    if (err) {
      res.status(400).json({ error: err.message });
      return;
    }
    res.json({ success: true });
  });
});

app.get('/api/favorites', (req, res) => {
  db.all('SELECT * FROM favorites ORDER BY created_at DESC', [], (err, rows) => {
    if (err) {
      res.status(500).json({ error: err.message });
      return;
    }
    res.json(rows);
  });
});

app.delete('/api/favorites/:code', (req, res) => {
  const { code } = req.params;
  db.run('DELETE FROM favorites WHERE fund_code = ?', [code], function(err) {
    if (err) {
      res.status(500).json({ error: err.message });
      return;
    }
    res.json({ success: true });
  });
});

app.get('/api/portfolio', async (req, res) => {
  try {
    const positions = await new Promise((resolve, reject) => {
      db.all('SELECT * FROM positions', [], (err, rows) => {
        if (err) reject(err);
        else resolve(rows);
      });
    });

    const portfolio = [];
    let totalCost = 0;
    let totalCurrent = 0;

    for (const pos of positions) {
      const fundData = await getFundDataFromEfund(pos.fund_code);
      
      if (fundData) {
        const currentPrice = parseFloat(fundData.gsz);
        const currentAmount = pos.shares * currentPrice;
        const costAmount = pos.shares * pos.cost_price;
        const earnings = currentAmount - costAmount;
        const earningsRate = (earnings / costAmount * 100).toFixed(2);
        
        portfolio.push({
          ...pos,
          currentPrice,
          currentAmount,
          costAmount,
          earnings,
          earningsRate: parseFloat(earningsRate),
          dayChange: parseFloat(fundData.gszzl)
        });
        
        totalCost += costAmount;
        totalCurrent += currentAmount;
      }
    }

    const totalEarnings = totalCurrent - totalCost;
    const totalEarningsRate = totalCost > 0 ? (totalEarnings / totalCost * 100).toFixed(2) : '0.00';

    res.json({
      portfolio,
      summary: {
        totalCost: totalCost.toFixed(2),
        totalCurrent: totalCurrent.toFixed(2),
        totalEarnings: totalEarnings.toFixed(2),
        totalEarningsRate: parseFloat(totalEarningsRate)
      }
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.use((req, res) => {
  res.sendFile(path.join(__dirname, 'dist/index.html'));
});

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
