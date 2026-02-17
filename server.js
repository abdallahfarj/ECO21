const express = require('express');
const sqlite3 = require('sqlite3').verbose();
const cors = require('cors');
const path = require('path');
const fs = require('fs');

const app = express();
const PORT = 3000;

// Middleware
app.use(cors());
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));
app.use(express.static('public'));

// إنشاء مجلد data إذا لم يكن موجوداً
const dataDir = path.join(__dirname, 'data');
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir);
}

// الاتصال بقاعدة البيانات
const dbPath = path.join(dataDir, 'maintenance.db');
const db = new sqlite3.Database(dbPath, (err) => {
  if (err) {
    console.error('❌ خطأ في الاتصال بقاعدة البيانات:', err.message);
  } else {
    console.log('✅ تم الاتصال بقاعدة البيانات:', dbPath);
    createTables();
  }
});

// إنشاء الجداول
function createTables() {
  const createAssetsTable = `
    CREATE TABLE IF NOT EXISTS assets (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      group_name TEXT NOT NULL,
      type_name TEXT NOT NULL,
      code TEXT NOT NULL,
      name TEXT NOT NULL,
      location TEXT,
      manufacturer TEXT,
      model TEXT,
      status TEXT DEFAULT 'Running',
      technical TEXT,
      files TEXT,
      locationLat REAL,
      locationLng REAL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `;

  const createMaintenanceTable = `
    CREATE TABLE IF NOT EXISTS maintenance (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      asset_id INTEGER,
      type TEXT,
      description TEXT,
      date DATETIME,
      technician TEXT,
      status TEXT DEFAULT 'pending',
      notes TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (asset_id) REFERENCES assets(id)
    )
  `;

  db.run(createAssetsTable, (err) => {
    if (err) {
      console.error('❌ خطأ في إنشاء جدول assets:', err.message);
    } else {
      console.log('✅ جدول assets جاهز');
    }
  });

  db.run(createMaintenanceTable, (err) => {
    if (err) {
      console.error('❌ خطأ في إنشاء جدول maintenance:', err.message);
    } else {
      console.log('✅ جدول maintenance جاهز');
    }
  });
}

// ==================== APIs ====================

// 1. الصفحة الرئيسية
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// 2. جلب جميع الأصول
app.get('/api/assets', (req, res) => {
  const { group, type } = req.query;
  let query = 'SELECT * FROM assets';
  let params = [];

  if (group && type) {
    query += ' WHERE group_name = ? AND type_name = ?';
    params = [group, type];
  } else if (group) {
    query += ' WHERE group_name = ?';
    params = [group];
  }

  query += ' ORDER BY created_at DESC';

  db.all(query, params, (err, rows) => {
    if (err) {
      console.error('❌ خطأ في جلب البيانات:', err.message);
      return res.status(500).json({ error: err.message });
    }
    console.log(`✅ تم جلب ${rows.length} سجل`);
    res.json(rows);
  });
});

// 3. جلب أصل واحد
app.get('/api/assets/:id', (req, res) => {
  const { id } = req.params;
  
  db.get('SELECT * FROM assets WHERE id = ?', [id], (err, row) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    if (!row) {
      return res.status(404).json({ error: 'الأصل غير موجود' });
    }
    res.json(row);
  });
});

// 4. إضافة أصل جديد
app.post('/api/assets', (req, res) => {
  const {
    group,
    type,
    code,
    name,
    location,
    manufacturer,
    model,
    status,
    technical,
    files,
    locationLat,
    locationLng
  } = req.body;

  // التحقق من البيانات الأساسية
  if (!group || !type || !code || !name) {
    return res.status(400).json({ error: 'الحقول الأساسية مطلوبة' });
  }

  const insertSQL = `
    INSERT INTO assets (
      group_name, type_name, code, name, location,
      manufacturer, model, status, technical, files,
      locationLat, locationLng
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `;

  const params = [
    group,
    type,
    code,
    name,
    location || '',
    manufacturer || '',
    model || '',
    status || 'Running',
    typeof technical === 'object' ? JSON.stringify(technical) : technical || '{}',
    typeof files === 'object' ? JSON.stringify(files) : files || '[]',
    locationLat || null,
    locationLng || null
  ];

  db.run(insertSQL, params, function(err) {
    if (err) {
      console.error('❌ خطأ في حفظ البيانات:', err.message);
      return res.status(500).json({ error: err.message });
    }

    console.log(`✅ تم حفظ الأصل - ID: ${this.lastID}, الكود: ${code}`);
    res.status(201).json({
      id: this.lastID,
      message: 'تم الحفظ بنجاح',
      code: code,
      name: name
    });
  });
});

// 5. تحديث أصل
app.put('/api/assets/:id', (req, res) => {
  const { id } = req.params;
  const {
    code,
    name,
    location,
    manufacturer,
    model,
    status,
    technical,
    files
  } = req.body;

  const updateSQL = `
    UPDATE assets 
    SET code = ?, name = ?, location = ?, manufacturer = ?,
        model = ?, status = ?, technical = ?, files = ?,
        updated_at = CURRENT_TIMESTAMP
    WHERE id = ?
  `;

  const params = [
    code,
    name,
    location,
    manufacturer,
    model,
    status,
    typeof technical === 'object' ? JSON.stringify(technical) : technical,
    typeof files === 'object' ? JSON.stringify(files) : files,
    id
  ];

  db.run(updateSQL, params, function(err) {
    if (err) {
      console.error('❌ خطأ في التحديث:', err.message);
      return res.status(500).json({ error: err.message });
    }

    if (this.changes === 0) {
      return res.status(404).json({ error: 'الأصل غير موجود' });
    }

    console.log(`✅ تم تحديث الأصل - ID: ${id}`);
    res.json({ message: 'تم التحديث بنجاح', changes: this.changes });
  });
});

// 6. حذف أصل
app.delete('/api/assets/:id', (req, res) => {
  const { id } = req.params;

  db.run('DELETE FROM assets WHERE id = ?', [id], function(err) {
    if (err) {
      console.error('❌ خطأ في الحذف:', err.message);
      return res.status(500).json({ error: err.message });
    }

    if (this.changes === 0) {
      return res.status(404).json({ error: 'الأصل غير موجود' });
    }

    console.log(`✅ تم حذف الأصل - ID: ${id}`);
    res.json({ message: 'تم الحذف بنجاح', deletedId: id });
  });
});

// 7. إحصائيات
app.get('/api/stats', (req, res) => {
  const queries = {
    total: 'SELECT COUNT(*) as count FROM assets',
    byGroup: 'SELECT group_name, COUNT(*) as count FROM assets GROUP BY group_name',
    byStatus: 'SELECT status, COUNT(*) as count FROM assets GROUP BY status'
  };

  const stats = {};

  db.get(queries.total, [], (err, row) => {
    if (err) return res.status(500).json({ error: err.message });
    stats.total = row.count;

    db.all(queries.byGroup, [], (err, rows) => {
      if (err) return res.status(500).json({ error: err.message });
      stats.byGroup = rows;

      db.all(queries.byStatus, [], (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        stats.byStatus = rows;
        res.json(stats);
      });
    });
  });
});

// تشغيل السيرفر
const server = app.listen(PORT, () => {
  console.log(`
╔════════════════════════════════════════════════╗
║   🚀 Airport Maintenance System Server       ║
║   📍 http://localhost:${PORT}                    ║
║   ✅ قاعدة البيانات: ${dbPath}
╚════════════════════════════════════════════════╝
  `);
});

// إغلاق قاعدة البيانات عند إيقاف السيرفر
process.on('SIGINT', () => {
  console.log('\n🛑 إيقاف السيرفر...');
  db.close((err) => {
    if (err) {
      console.error(err.message);
    }
    console.log('✅ تم إغلاق الاتصال بقاعدة البيانات');
    server.close(() => {
      console.log('✅ تم إيقاف السيرفر');
      process.exit(0);
    });
  });
});

process.on('SIGTERM', () => {
  console.log('\n🛑 إيقاف السيرفر...');
  db.close(() => {
    server.close(() => {
      process.exit(0);
    });
  });
});
