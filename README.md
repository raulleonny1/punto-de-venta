# PTV · Punto de venta + Taquilla

App móvil para vender productos (código de barras o numeración) y boletos de auditorio con mapa de asientos.

**Stack:** Next.js · Firebase Auth/Firestore · Vercel

## Pantallas

- **Vender** — escaneo/número, catálogo rápido, carrito y cobro
- **Eventos** — funciones, grilla de asientos, boletos al carrito
- **Catálogo** — alta/edición con barras o SKU (admin)
- **Más** — historial, usuarios (admin), cerrar sesión

Roles: `admin` y `cashier`.

## 1. Firebase

1. Crea un proyecto en [Firebase Console](https://console.firebase.google.com/)
2. Activa **Authentication → Email/Password**
3. Crea **Firestore** (modo producción) y pega las reglas de `firestore.rules`
4. (Opcional) Storage con `storage.rules`
5. En Project settings → Your apps → Web, copia la config

Crea el primer usuario en Authentication (email/password). Al iniciar sesión la primera vez, la app lo registra en `users/{uid}` como **admin**.

## 2. Variables de entorno

```bash
cp .env.example .env.local
```

Completa:

```
NEXT_PUBLIC_FIREBASE_API_KEY=
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=
NEXT_PUBLIC_FIREBASE_PROJECT_ID=
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=
NEXT_PUBLIC_FIREBASE_APP_ID=
```

## 3. Desarrollo local

```bash
npm install
npm run dev
```

Abre `http://localhost:3000` en el celular (misma red) o con DevTools en modo móvil.

## 4. GitHub

```bash
git init
git add .
git commit -m "Initial PTV POS + auditorium app"
gh repo create ptv --private --source=. --remote=origin --push
```

## 5. Vercel

1. Importa el repo en [Vercel](https://vercel.com)
2. Framework: Next.js
3. Añade las mismas variables `NEXT_PUBLIC_FIREBASE_*`
4. Deploy

## Uso rápido

1. Entra con el admin
2. **Catálogo → Nuevo**: elige código de barras (cámara) o numeración
3. **Eventos → Nuevo**: define filas/columnas y precio
4. **Vender** o mapa de asientos → carrito → cobrar

## Notas

- Diseño pensado solo para móvil (ancho máx. 430px)
- Crear cajeros desde **Más → Configuración** (Firebase cambia la sesión al usuario nuevo; vuelve a entrar como admin)
- Índices: la consulta de ventas ordena por `createdAt`; Firestore puede pedir un índice simple la primera vez
