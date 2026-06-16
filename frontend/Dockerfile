# Stage 1: Build the Angular app in Node 20 environment
FROM node:20-alpine AS builder
WORKDIR /app

# Copy dependency manifests
COPY package*.json ./

# Install project dependencies
RUN npm install --legacy-peer-deps

# Copy code contents
COPY . .

# Compile production bundles
RUN npm run build

# Stage 2: Serve the compiled app with Nginx
FROM nginx:alpine

# Copy build artifacts to Nginx server root
COPY --from=builder /app/dist/frontend/browser /usr/share/nginx/html

# Copy custom Nginx configuration
COPY nginx.conf /etc/nginx/conf.d/default.conf

# Expose server port
EXPOSE 8080

# Run Nginx
CMD ["nginx", "-g", "daemon off;"]
