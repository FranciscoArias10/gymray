# GymRay

Aplicación móvil de gestión para gimnasios construida con **Expo + React Native**. Permite registrar entradas y membresías, controlar la caja diaria, administrar clientes y gestionar recepcionistas desde una sola app multiplataforma (iOS, Android y Web).

## Características

- **Registro de entradas**: cobro por día o acceso gratis para socios con membresía activa.
- **Membresías**: venta y renovación por planes (semanal, mensual, trimestral), con fechas de vencimiento y avisos de renovación.
- **Clientes**: alta, búsqueda, historial de visitas y eliminación automática de clientes de un solo día.
- **Caja diaria**:
  - Apertura de caja indicando el efectivo inicial.
  - Fondo para vueltos y retiros del dueño.
  - Cierre de caja con efectivo esperado vs. contado y cálculo de diferencias.
  - Historial de movimientos y resumen semanal.
- **Recepción**: cuentas de recepcionista con permisos limitados, creadas por el dueño.
- **Multi-sede y roles**: panel de administrador para gestionar gimnasios y facturación.
- **Facturación**: período de prueba, estado de pago, suspensión y control de acceso (completo / solo lectura / bloqueado).

## Tecnologías

- [Expo](https://docs.expo.dev/) ~58
- [React Native](https://reactnative.dev/) 0.88 + React 19
- TypeScript
- React Native Web
- [Supabase](https://supabase.com/) (Postgres + Auth + Edge Functions)
- `@supabase/supabase-js`, `expo-sqlite` (sesión persistente)
- `react-native-svg`, `expo-linear-gradient`, `expo-image-picker`, `expo-font`

## Requisitos

- Node.js (LTS)
- npm
- App **Expo Go** o un emulador/simulador para probar en dispositivo

## Instalación

```bash
npm install
```

## Backend con Supabase

La app usa Supabase como base de datos (Postgres) y para la autenticación. Requiere conexión a internet.

### 1. Crear el proyecto

1. Crea un proyecto en <https://database.new>.
2. En *Project Settings → API* copia la **Project URL** y la **Publishable/anon key**.
3. Copia `.env.example` a `.env` y rellena:

```bash
EXPO_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=xxxx
```

### 2. Crear el esquema y las políticas (RLS)

En el **SQL Editor** pega y ejecuta el contenido de
`supabase/migrations/0001_init.sql`. Esto crea las tablas, los índices, las
políticas RLS y el trigger que crea gimnasio + dueño + planes al registrarse.

Alternativa con CLI:

```bash
npm install -g supabase
supabase login
supabase link --project-ref <project-ref>
supabase db push
```

### 3. Desplegar las Edge Functions

Las operaciones privilegiadas (crear recepcionistas, crear gimnasios desde el
panel admin y eliminar cuentas) usan la `service_role` y viven en
`supabase/functions/`:

```bash
supabase functions deploy create-staff
supabase functions deploy delete-staff
supabase functions deploy admin-create-gym
supabase functions deploy delete-account
```

Supabase inyecta `SUPABASE_URL` y `SUPABASE_SERVICE_ROLE_KEY` automáticamente;
no las pongas en el cliente.

### 4. Crear el usuario administrador

1. En *Authentication → Users → Add user* crea el usuario admin (correo y
   contraseña).
2. En el **SQL Editor** dale el rol de administrador:

```sql
update public.profiles set role = 'admin' where email = 'admin@gymray.app';
```

3. Inicia sesión en la app con ese correo. Ya no existe la contraseña fija
   `admin123`.

### 5. Confirmación de correo y recuperación de contraseña

- En *Authentication → Providers → Email* puedes activar o desactivar
  **Confirm email**.
- La recuperación usa un código OTP de 6 dígitos de Supabase Auth. Edita la
  plantilla **Magic Link** para incluir el token:

```html
<p>Tu código para restablecer la contraseña es:</p>
<h2>{{ .Token }}</h2>
<p>Vence en 10 minutos.</p>
```

- Supabase envía los correos con su SMTP integrado (con límites). Para
  producción configura un SMTP propio en *Authentication → SMTP*.
- EmailJS quedó como opcional y ya no se usa para recuperar contraseña.

## Ejecutar el proyecto

```bash
npm start        # inicia el servidor de desarrollo de Expo
npm run android  # abre en Android
npm run ios      # abre en iOS
npm run web      # abre en el navegador
```

> Tras cambiar `.env` reinicia con `npx expo start -c`.

## Scripts

| Script            | Descripción                          |
| ----------------- | ------------------------------------ |
| `npm start`       | Inicia el servidor de Expo           |
| `npm run android` | Ejecuta en Android                   |
| `npm run ios`     | Ejecuta en iOS                       |
| `npm run web`     | Ejecuta en Web                       |
| `npm run lint`    | Ejecuta el linter (Expo ESLint)      |

Verificación de tipos:

```bash
npx tsc --noEmit
```

## Estructura del proyecto

```text
.
├── App.tsx               # Shell de la app, navegación principal y modales
├── index.ts              # Punto de entrada de Expo
├── app.json              # Configuración de Expo
├── supabase/
│   ├── migrations/       # Esquema SQL, RLS y trigger de registro
│   └── functions/        # Edge Functions privilegiadas
├── src/
│   ├── supabase.ts       # Cliente de Supabase y sesión persistente
│   ├── db.ts             # Consultas y escrituras a la base de datos
│   ├── store.ts          # Estado global, autenticación y lógica de negocio
│   ├── theme.ts          # Colores, tipografías y helpers de tema
│   ├── ui.tsx            # Componentes de UI reutilizables (Sheet, botones, filas…)
│   ├── icons.tsx         # Iconos SVG
│   ├── validation.ts     # Validaciones de datos
│   └── screens/          # Pantallas: Home, Clients, CheckIn, CloseCash, OpenCash,
│                         # CashMove, History, Staff, Settings, Account, Admin, Login
└── assets/               # Iconos y splash de la app
```

## Roles de usuario

- **Dueño del gimnasio**: acceso completo a clientes, caja, historial, personal y ajustes.
- **Recepcionista**: acceso limitado a registrar entradas y consultar clientes.
- **Administrador**: gestión de gimnasios, facturación y suspensión de cuentas.

## Persistencia

Los datos viven en Supabase (Postgres) y se protegen con Row Level Security.
La sesión de autenticación se guarda en el dispositivo con `expo-sqlite` para que
el usuario siga conectado entre aperturas de la app. No hay caché de datos para
uso offline: se requiere conexión.

## Licencia

Proyecto privado.
