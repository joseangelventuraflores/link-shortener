# 1. Usar la imagen oficial de Node.js
FROM node:20

# 2. Crear un directorio dentro del contenedor
WORKDIR /usr/src/app

# 3. Copiar los archivos de dependencias
COPY package*.json ./

# 4. Instalar las dependencias
RUN npm install

# 5. Copiar todo el resto del proyecto
COPY . .

# 6. Exponer el puerto que usa tu backend
EXPOSE 3000

# 7. Comando para iniciar la aplicación
CMD ["npm", "start"]
