 class URLShortener {
    constructor() {
        this.token = null;
        this.user = null;
        this.initializeApp();
    }

    initializeApp() {
        this.checkAuthentication();
        this.bindEvents();
        this.bindAuthModalEvents();
        this.loadUserLinks();
    }

    checkAuthentication() {
        // Verificar si hay token en URL (callback de Google)
        const urlParams = new URLSearchParams(window.location.search);
        const token = urlParams.get('token');
        
        if (token) {
            this.handleGoogleCallback(token);
            return;
        }

        // Verificar token en localStorage
        const savedToken = localStorage.getItem('authToken');
        if (savedToken) {
            this.validateToken(savedToken);
        } else {
            this.showLoginSection();
        }
    }

    handleGoogleCallback(token) {
    localStorage.setItem('authToken', token);
    this.token = token;
    this.decodeToken();
    
    // Limpiar URL
    window.history.replaceState({}, document.title, window.location.pathname);
    
    this.showUserSection();
    this.loadUserLinks();
    this.hideAuthModal(); // ← Agrega esta línea
}

    validateToken(token) {
        try {
            const payload = JSON.parse(atob(token.split('.')[1]));
            const isExpired = Date.now() >= payload.exp * 1000;
            
            if (isExpired) {
                this.logout();
                return;
            }
            
            this.token = token;
            this.decodeToken();
            this.showUserSection();
        } catch (error) {
            console.error('Error validando token:', error);
            this.logout();
        }
    }

    decodeToken() {
        try {
            const payload = JSON.parse(atob(this.token.split('.')[1]));
            this.user = {
                id: payload.id,
                name: payload.name,
                email: payload.email
            };
        } catch (error) {
            console.error('Error decodificando token:', error);
        }
    }

    bindEvents() {
        // Formulario de acortar URL
        document.getElementById('shorten-form').addEventListener('submit', (e) => {
            e.preventDefault();
            this.shortenURL();
        });

        // Botón de copiar
        document.getElementById('copy-btn').addEventListener('click', () => {
            this.copyToClipboard();
        });

        // Botón de logout
        document.getElementById('logout-btn').addEventListener('click', () => {
            this.logout();
        });

        // Login con Google
        document.getElementById('google-login').addEventListener('click', () => {
            this.googleLogin();
        });

        // Toggle entre login y registro
        document.getElementById('show-register').addEventListener('click', (e) => {
            e.preventDefault();
            this.showRegisterForm();
        });

        document.getElementById('show-login').addEventListener('click', (e) => {
            e.preventDefault();
            this.showLoginForm();
        });

        // Formulario de registro
        document.getElementById('register-form').addEventListener('submit', (e) => {
            e.preventDefault();
            this.register();
        });

        // Formulario de login
        document.getElementById('login-form').addEventListener('submit', (e) => {
            e.preventDefault();
            this.login();
        });
    }

    bindAuthModalEvents() {
    // Toggle del modal de autenticación
    document.getElementById('auth-toggle-btn').addEventListener('click', () => {
        this.showAuthModal();
    });

    // Cerrar modal
    document.getElementById('close-auth-modal').addEventListener('click', () => {
        this.hideAuthModal();
    });

    // Cerrar modal al hacer click fuera
    document.getElementById('auth-modal').addEventListener('click', (e) => {
        if (e.target.id === 'auth-modal') {
            this.hideAuthModal();
        }
    });

    // Cerrar modal con ESC
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && !document.getElementById('auth-modal').classList.contains('hidden')) {
            this.hideAuthModal();
        }
    });
}

    showLoginForm() {
        document.getElementById('login-form').classList.remove('hidden');
        document.getElementById('register-form').classList.add('hidden');
        document.getElementById('show-login').classList.add('active');
        document.getElementById('show-register').classList.remove('active');
    }

    showRegisterForm() {
        document.getElementById('register-form').classList.remove('hidden');
        document.getElementById('login-form').classList.add('hidden');
        document.getElementById('show-register').classList.add('active');
        document.getElementById('show-login').classList.remove('active');
    }

    showAuthModal() {
    document.getElementById('auth-modal').classList.remove('hidden');
    // Mostrar formulario de login por defecto
    this.showLoginForm();
    }
    hideAuthModal() {
    document.getElementById('auth-modal').classList.add('hidden');
    // Limpiar formularios
    document.getElementById('login-form').reset();
    document.getElementById('register-form').reset();
    }

    async register() {
        const name = document.getElementById('register-name').value;
        const email = document.getElementById('register-email').value;
        const password = document.getElementById('register-password').value;
        const registerBtn = document.getElementById('register-btn');

        try {
            registerBtn.disabled = true;
            registerBtn.textContent = 'Registrando...';

            const response = await fetch('/users/register', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    name: name,
                    email: email,
                    password: password
                })
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.error || 'Error en el registro');
            }

            // Auto-login después del registro
            await this.loginWithCredentials(email, password);

        } catch (error) {
            this.showError(error.message);
        } finally {
            registerBtn.disabled = false;
            registerBtn.textContent = 'Registrarse';
        }
    }

    async login() {
        const email = document.getElementById('login-email').value;
        const password = document.getElementById('login-password').value;
        
        await this.loginWithCredentials(email, password);
    }

    async loginWithCredentials(email, password) {
    const loginBtn = document.getElementById('login-btn');

    try {
        loginBtn.disabled = true;
        loginBtn.textContent = 'Iniciando sesión...';

        const response = await fetch('/users/login', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                email: email,
                password: password
            })
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || 'Error en el login');
        }

        localStorage.setItem('authToken', data.token);
        this.token = data.token;
        this.user = data.user;
        
        this.showUserSection();
        this.loadUserLinks();
        this.showMessage('¡Bienvenido!');
        this.hideAuthModal();
    } catch (error) {
        this.showError(error.message);
    } finally {
        loginBtn.disabled = false;
        loginBtn.textContent = 'Iniciar sesión';
    }
}

    async shortenURL() {
        const originalUrl = document.getElementById('original-url').value;
        const customCode = document.getElementById('custom-code').value;
        const expirationDays = document.getElementById('expiration-days').value;
        const shortenBtn = document.getElementById('shorten-btn');

        if (!this.validateURL(originalUrl)) {
            this.showError('Por favor, ingresa una URL válida');
            return;
        }

        try {
            shortenBtn.disabled = true;
            shortenBtn.textContent = 'Acortando...';

            const headers = {
                'Content-Type': 'application/json'
            };

            if (this.token) {
                headers['Authorization'] = `Bearer ${this.token}`;
            }

            const requestBody = {
                original_url: originalUrl,
                custom_code: customCode || undefined,
                expiration_days: expirationDays || undefined
            };

            // Solo agregar user_id si el usuario está autenticado
            if (this.user?.id) {
                requestBody.user_id = this.user.id;
            }

            const response = await fetch('/shorten', {
                method: 'POST',
                headers: headers,
                body: JSON.stringify(requestBody)
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.error || 'Error al acortar la URL');
            }

            this.showResult(data.short_url);
            this.loadUserLinks();

        } catch (error) {
            this.showError(error.message);
        } finally {
            shortenBtn.disabled = false;
            shortenBtn.textContent = 'Acortar URL';
        }
    }

    validateURL(url) {
        try {
            const urlObj = new URL(url);
            return urlObj.protocol === 'http:' || urlObj.protocol === 'https:';
        } catch {
            return false;
        }
    }

    showResult(shortUrl) {
        const resultSection = document.getElementById('result-section');
        const shortUrlInput = document.getElementById('short-url');
        
        shortUrlInput.value = shortUrl;
        resultSection.classList.remove('hidden');
        
        this.generateQRCode(shortUrl);
        
        // Scroll to result
        resultSection.scrollIntoView({ behavior: 'smooth' });
    }

    generateQRCode(url) {
        const qrContainer = document.getElementById('qr-code');
        qrContainer.innerHTML = '';
        
        try {
            new QRCode(qrContainer, {
                text: url,
                width: 128,
                height: 128,
                colorDark: "#000000",
                colorLight: "#FFFFFF",
                correctLevel: QRCode.CorrectLevel.H
            });
        } catch (error) {
         console.error('Error generando QR:', error);
         qrContainer.innerHTML = '<p style="color:red;">Error generando código QR</p>';
      }
    }

    async copyToClipboard() {
        const shortUrlInput = document.getElementById('short-url');
        
        try {
            await navigator.clipboard.writeText(shortUrlInput.value);
            
            const copyBtn = document.getElementById('copy-btn');
            const originalText = copyBtn.textContent;
            copyBtn.textContent = '✅ Copiado!';
            
            setTimeout(() => {
                copyBtn.textContent = originalText;
            }, 2000);
        } catch (error) {
            console.error('Error copiando al portapapeles:', error);
            
            // Fallback para navegadores antiguos
            shortUrlInput.select();
            document.execCommand('copy');
            this.showMessage('URL copiada al portapapeles');
        }
    }

    async loadUserLinks() {
        if (!this.token) return;

        try {
            const response = await fetch('/links', {
                headers: {
                    'Authorization': `Bearer ${this.token}`
                }
            });

            if (!response.ok) {
                throw new Error('Error cargando enlaces');
            }

            const links = await response.json();
            this.displayUserLinks(links);

        } catch (error) {
            console.error('Error cargando enlaces:', error);
        }
    }

    displayUserLinks(links) {
        const historySection = document.getElementById('history-section');
        const linksList = document.getElementById('links-list');

        if (!links || links.length === 0) {
            linksList.innerHTML = '<p class="no-links">Aún no has acortado ningún enlace</p>';
            historySection.classList.remove('hidden');
            return;
        }

        linksList.innerHTML = links.map(link => {
            // Construir la URL corta correctamente
            const shortUrl = `${window.location.origin}/${link.short_code}`;
            
            return `
                <div class="link-item">
                    <div class="link-header">
                        <a href="${shortUrl}" target="_blank" class="link-short">
                            ${shortUrl}
                        </a>
                        <button class="btn btn-danger delete-btn" data-id="${link.id}">
                            🗑️ Eliminar
                        </button>
                    </div>
                    <div class="link-original">${this.truncateUrl(link.original_url)}</div>
                    <div class="link-stats">
                        <span>Creado: ${new Date(link.created_at).toLocaleDateString()}</span>
                        <span class="link-clicks">${link.clicks || 0} clicks</span>
                        ${link.expires_at ? 
                            `<span class="link-expiry">Expira: ${new Date(link.expires_at).toLocaleDateString()}</span>` : 
                            ''
                        }
                    </div>
                </div>
            `;
        }).join('');

        // Agregar event listeners a los botones de eliminar
        document.querySelectorAll('.delete-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const linkId = e.target.dataset.id;
                this.deleteLink(linkId);
            });
        });

        historySection.classList.remove('hidden');
    }

    truncateUrl(url, maxLength = 60) {
        if (url.length <= maxLength) return url;
        return url.substring(0, maxLength) + '...';
    }

    async deleteLink(linkId) {
        if (!confirm('¿Estás seguro de que quieres eliminar este enlace?')) {
            return;
        }

        try {
            const response = await fetch(`/links/${linkId}`, {
                method: 'DELETE',
                headers: {
                    'Authorization': `Bearer ${this.token}`
                }
            });

            if (!response.ok) {
                throw new Error('Error eliminando enlace');
            }

            this.loadUserLinks();
            this.showMessage('Enlace eliminado correctamente');

        } catch (error) {
            this.showError('Error eliminando el enlace');
        }
    }

    googleLogin() {
        window.location.href = '/auth/google';
    }

    logout() {
        localStorage.removeItem('authToken');
        this.token = null;
        this.user = null;
        
        // Limpiar formularios
        document.getElementById('shorten-form').reset();
        document.getElementById('result-section').classList.add('hidden');
        
        // Llamar al endpoint de logout del servidor
        fetch('/logout', { method: 'GET' });
        
        this.showLoginSection();
    }

    showLoginSection() {
    document.getElementById('user-info').classList.add('hidden');
    document.getElementById('auth-button-container').classList.remove('hidden');
    document.getElementById('history-section').classList.add('hidden');
    }

    showUserSection() {
    document.getElementById('auth-button-container').classList.add('hidden');
    document.getElementById('auth-modal').classList.add('hidden');
    
    const userInfo = document.getElementById('user-info');
    const userName = document.getElementById('user-name');
    
    function fixEncoding(str) {
     return decodeURIComponent(escape(str));
  }

  userName.textContent = `Hola, ${fixEncoding(this.user?.name || 'Usuario')}`;

    userInfo.classList.remove('hidden');
    
    // Limpiar formularios del modal
    document.getElementById('login-form').reset();
    document.getElementById('register-form').reset();
    
    this.hideAuthModal(); 
    }

    showError(message) {
        // Crear notificación de error
        this.showNotification(message, 'error');
    }

    showMessage(message) {
        // Crear notificación de éxito
        this.showNotification(message, 'success');
    }

    showNotification(message, type = 'info') {
        // Eliminar notificación existente
        const existingNotification = document.querySelector('.notification');
        if (existingNotification) {
            existingNotification.remove();
        }

        const notification = document.createElement('div');
        notification.className = `notification notification-${type}`;
        notification.innerHTML = `
            <span>${type === 'error' ? '❌' : '✅'} ${message}</span>
            <button class="notification-close">&times;</button>
        `;

        document.body.appendChild(notification);

        // Mostrar notificación
        setTimeout(() => {
            notification.classList.add('show');
        }, 100);

        // Auto-remover después de 5 segundos
        setTimeout(() => {
            notification.classList.remove('show');
            setTimeout(() => {
                if (notification.parentNode) {
                    notification.remove();
                }
            }, 300);
        }, 5000);

        // Cerrar al hacer click
        notification.querySelector('.notification-close').addEventListener('click', () => {
            notification.classList.remove('show');
            setTimeout(() => {
                if (notification.parentNode) {
                    notification.remove();
                }
            }, 300);
        });
    }
}

// Inicializar la aplicación cuando el DOM esté listo
document.addEventListener('DOMContentLoaded', () => {
    new URLShortener();
});