import express from "express";
import dotenv from "dotenv";
import cors from "cors";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import cron from "node-cron";
import path from "path";
import { fileURLToPath } from "url";
import session from "express-session";
import passport from "./auth/google.js";
import shortenerRoutes from "./routes/shortener.js";
import userRoutes from "./routes/users.js";
import db from "./db.js";
import jwt from "jsonwebtoken";
import { anonymousLimiter } from "./middleware/anonymousLimiter.js";

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

// __dirname para ES modules
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Seguridad
app.use(helmet());
app.use(cors({
    origin: process.env.CORS_ORIGIN || "http://localhost:3000",
    methods: ["GET", "POST", "DELETE"],
    credentials: true
}));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Límite de peticiones
const limiter = rateLimit({
    windowMs: 60 * 60 * 1000, // 1 hora
    max: 50,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: "Demasiadas solicitudes. Intenta de nuevo más tarde." }
});
app.use(limiter);

// Servir frontend estático
app.use(express.static(path.join(__dirname, "public")));

// Sesiones y Passport
app.use(
    session({
        secret: process.env.JWT_SECRET,
        resave: false,
        saveUninitialized: true,
        cookie: { secure: false } // Cambiar a true en producción con HTTPS
    })
);

app.use(passport.initialize());
app.use(passport.session());

// 🔑 Autenticación con Google
app.get(
    "/auth/google",
    passport.authenticate("google", { scope: ["profile", "email"] })
);

app.get(
    "/auth/google/callback",
    passport.authenticate("google", { failureRedirect: "/" }),
    (req, res) => {
        const user = req.user;
        // Crear token JWT
        const token = jwt.sign(
            {
                id: user.id,
                email: user.email,
                name: user.name,
            },
            process.env.JWT_SECRET,
            { expiresIn: "1d" }
        );
        // Redirigir al frontend con el token en la URL
        const redirectUrl = `http://localhost:3000/?token=${token}`;
        res.redirect(redirectUrl);
    }
);

app.get("/logout", (req, res) => {
    req.logout(() => {
        res.redirect("/");
    });
});

// Rutas API
app.use("/", shortenerRoutes);
app.use("/users", userRoutes);

// 🧹 Cron job: eliminar enlaces expirados
cron.schedule("0 */12 * * *", async () => {
    try {
        const [result] = await db.query(
            "DELETE FROM links WHERE expires_at IS NOT NULL AND expires_at < NOW()"
        );
        console.log(`🧹 Limpieza automática: enlaces eliminados = ${result.affectedRows}`);
    } catch (err) {
        console.error("Error en limpieza automática:", err);
    }
});

app.listen(PORT, () => console.log(`🚀 Servidor corriendo en http://localhost:${PORT}`));
