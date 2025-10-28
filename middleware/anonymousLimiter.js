import db from "../db.js";
import jwt from "jsonwebtoken";

export const anonymousLimiter = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (authHeader) {
      // El usuario tiene token (logueado)
      const token = authHeader.split(" ")[1];
      jwt.verify(token, process.env.JWT_SECRET, (err, user) => {
        if (err) return res.status(403).json({ error: "Token inválido" });
        req.user = user;
        return next();
      });
    } else {
      // Usuario anónimo: limitar por IP
      const ip = req.ip;
      const [rows] = await db.query(
        "SELECT COUNT(*) AS count FROM links WHERE ip_address = ? AND created_at >= DATE_SUB(NOW(), INTERVAL 1 DAY)",
        [ip]
      );

      if (rows[0].count >= 3) {
        return res.status(429).json({
          error: "Has alcanzado el límite de 3 acortamientos por día. Crea una cuenta para seguir usando el servicio sin límites.",
        });
      }

      // Guardar IP del enlace luego en la creación
      req.ip_address = ip;
      next();
    }
  } catch (err) {
    console.error("Error en anonymousLimiter:", err);
    res.status(500).json({ error: "Error en validación del límite" });
  }
};
