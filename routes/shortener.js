import express from "express";
import db from "../db.js"; // tu conexión MySQL
import jwt from "jsonwebtoken";
import { nanoid } from "nanoid";

const router = express.Router();

// Middleware de autenticación
function authenticateToken(req, res, next) {
  const authHeader = req.headers["authorization"];
  const token = authHeader && authHeader.split(" ")[1];
  if (!token) return res.status(401).json({ error: "Acceso denegado" });

  jwt.verify(token, process.env.JWT_SECRET, (err, user) => {
    if (err) return res.status(403).json({ error: "Token inválido" });
    req.user = user;
    next();
  });
}

// Validar URL
function isValidUrl(url) {
  try {
    const parsed = new URL(url);
    const allowed = ["http:", "https:"];
    if (!allowed.includes(parsed.protocol)) return false;
    const forbidden = ["localhost", "127.0.0.1"];
    if (forbidden.includes(parsed.hostname)) return false;
    return Boolean(parsed.hostname);
  } catch {
    return false;
  }
}

// --- POST /shorten (usuarios autenticados o anónimos)
router.post("/shorten", authenticateToken, async (req, res) => {
  try {
    const { original_url, custom_code, expiration_days } = req.body;
    const userId = req.user ? req.user.id : null;

    if (!original_url) return res.status(400).json({ error: "Falta la URL original" });
    if (!isValidUrl(original_url)) return res.status(400).json({ error: "URL inválida" });

    // 1 Revisar si ya existe esa URL para el mismo usuario
    if (userId) {
      const [existing] = await db.query(
        "SELECT * FROM links WHERE original_url = ? AND user_id = ?",
        [original_url, userId]
      );
      if (existing.length > 0) {
        const shortUrl = `${req.protocol}://${req.get("host")}/${existing[0].short_code}`;
        return res.json({ short_url: shortUrl });
      }
    }

    // 2 Revisar código personalizado
    let shortCode = custom_code ? custom_code.trim() : nanoid(6);

    if (custom_code) {
      const [codeCheck] = await db.query(
        "SELECT * FROM links WHERE short_code = ?",
        [shortCode]
      );
      if (codeCheck.length > 0) return res.status(400).json({ error: "Código personalizado en uso" });
    }

    // 3 Calcular fecha de expiración (opcional)
    let expiresAt = null;
    if (expiration_days && !isNaN(expiration_days)) {
      const now = new Date();
      now.setDate(now.getDate() + Number(expiration_days));
      expiresAt = now;
    }

    // 4 Insertar nuevo enlace
    await db.query(
      "INSERT INTO links (user_id, original_url, short_code, expires_at, created_at) VALUES (?, ?, ?, ?, NOW())",
      [userId, original_url, shortCode, expiresAt]
    );

    const shortUrl = `${req.protocol}://${req.get("host")}/${shortCode}`;
    res.json({ short_url: shortUrl });

  } catch (err) {
    console.error("Error al acortar URL:", err);
    res.status(500).json({ error: "Error interno del servidor" });
  }
});

// --- GET /links (historial del usuario)
router.get("/links", authenticateToken, async (req, res) => {
  try {
    const userId = req.user.id;
    const [rows] = await db.query(
      "SELECT id, original_url, short_code, clicks, created_at, expires_at FROM links WHERE user_id = ? ORDER BY created_at DESC",
      [userId]
    );
    res.json(rows);
  } catch (err) {
    console.error("Error al obtener enlaces:", err);
    res.status(500).json({ error: "Error interno del servidor" });
  }
});

// --- DELETE /links/:id (eliminar enlace propio)
router.delete("/links/:id", authenticateToken, async (req, res) => {
  try {
    const userId = req.user.id;
    const linkId = req.params.id;
    const [result] = await db.query(
      "DELETE FROM links WHERE id = ? AND user_id = ?",
      [linkId, userId]
    );
    if (result.affectedRows === 0) return res.status(403).json({ error: "No puedes eliminar este enlace" });
    res.json({ message: "Enlace eliminado correctamente" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Error interno del servidor" });
  }
});

// --- GET /:short_code (redirigir)
router.get("/:short_code", async (req, res) => {
  const { short_code } = req.params;
  try {
    const [rows] = await db.query(
      "SELECT original_url, clicks, expires_at FROM links WHERE short_code = ?",
      [short_code]
    );
    if (rows.length === 0) return res.status(404).send("Link no encontrado");

    const link = rows[0];
    if (link.expires_at && new Date() > new Date(link.expires_at)) return res.status(410).send("Link expirado");

    await db.query("UPDATE links SET clicks = clicks + 1 WHERE short_code = ?", [short_code]);
    res.redirect(link.original_url);
  } catch (err) {
    console.error(err);
    res.status(500).send("Error del servidor");
  }
});

export default router;
