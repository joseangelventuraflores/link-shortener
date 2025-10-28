import passport from "passport";
import { Strategy as GoogleStrategy } from "passport-google-oauth20";
import db from "../db.js"; // tu base de datos
passport.use(
    new GoogleStrategy(
        { clientID: process.env.GOOGLE_CLIENT_ID,
            clientSecret: process.env.GOOGLE_CLIENT_SECRET,
            callbackURL: "/auth/google/callback",
        },
        async (accessToken, refreshToken, profile, done) => {
            // aquí buscas o creas al usuario en tu DB
            const googleId = profile.id;
            const name = profile.displayName;
            const email = profile.emails[0].value;
            
            const [rows] = await db.query("SELECT * FROM users WHERE google_id = ?", [googleId]);
            let user;
            if (rows.length > 0) {
                user = rows[0];
            } else {
                const [result] = await db.query(
                     "INSERT INTO users (google_id, name, email) VALUES (?, ?, ?)",
                     [googleId, name, email]
                    ); user = { id: result.insertId, google_id:
                        googleId, name, email
                    };
                }
                
                return done(null, user);
            }
        )
    );
    passport.serializeUser((user, done) =>
        {
            done(null, user.id);
        });
    passport.deserializeUser(async (id, done) =>
        {
            const [rows] = await db.query("SELECT * FROM users WHERE id = ?", [id]);
            done(null, rows[0]);
        });
    export default passport; 