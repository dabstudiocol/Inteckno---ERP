# Guía Operativa de Bootstrap — Firebase Auth & Firestore Zero-Trust (Sprint 0.2)

Esta guía explica el orden exacto de configuración en **Firebase Console** y despliegue CLI para activar la autenticación real con Firebase Auth y las reglas `firestore.rules` Zero-Trust **sin bloquear el acceso del Administrador ni perder el historial operativo**.

---

## ⚠️ Regla de Oro Antes de Desplegar `firestore.rules`

Con Sprint 0.2:
1. Toda lectura y escritura en Firestore exige sesión válida en Firebase Authentication (`request.auth != null`).
2. Las contraseñas ya **no** existen en el código fuente ni en `users/{userId}` (`!('password' in data)`).
3. Si despliegas `firestore.rules` **antes** de habilitar **Email/Password** en Firebase Auth y crear al menos el usuario administrador inicial (`sistemas@inteckno.com`), nadie podrá autenticarse hasta que dicho usuario exista en **Authentication → Users**.

---

## Paso 1: Configurar Firebase Authentication en la Consola de Firebase

1. Ingresa a **Firebase Console** → selecciona el proyecto **inteckno-erp**.
2. Ve a **Build → Authentication → Sign-in method** (o **Authentication → Get started** si es primera vez):
   - Habilita el proveedor **Email/Password** (`Correo electrónico / Contraseña`) → **Guardar**.
   - *(Opcional recomendado)* Verifica en **Authentication → Settings → Authorized domains** que figuren:
     - `inteckno-erp.web.app`
     - `inteckno-erp.firebaseapp.com`
     - `inteckno.web.app` *(tu dominio de hosting actual)*
     - `localhost` *(para pruebas locales)*
3. Ve a **Authentication → Users → Add user** y crea la cuenta raíz del administrador:
   - **Email:** `sistemas@inteckno.com`
   - **Password:** define la contraseña privada oficial *(mínimo 10–12 caracteres, distinta de cualquier valor previo expuesto)*.
   - **Importante:** repítelo para los usuarios iniciales prioritarios (p. ej. Gerencia General, Gerencia Administrativa, Talento Humano), o crea el resto directamente desde el módulo **Gestión Usuarios TI** dentro del ERP una vez autenticado como `sistemas@inteckno.com` (el ERP ahora aprovisiona automáticamente el usuario en Firebase Auth con instancia secundaria sin cerrar la sesión del administrador).

---

## Paso 2: Garantizar Resolución de Rol para IDs Corporativos (`USR-xx`)

En Firestore los perfiles corporativos históricos utilizan IDs de negocio (`users/USR-99` para `sistemas@inteckno.com`, `users/USR-07`, etc.), cuyo ID de documento no coincide con el `uid` aleatorio que asigna Firebase Auth.

Las nuevas reglas `firestore.rules` resuelven el rol en tres niveles:
1. `request.auth.token.role` *(Custom Claim si se configura en Cloud Functions)*
2. `users/{request.auth.uid}.data.role`
3. `user_roles_by_email/{request.auth.token.email}.data.role`

**Importante sobre `user_roles_by_email`:**
- Antes de desplegar las reglas finales o inmediatamente tras crear `sistemas@inteckno.com`, asegúrate de que exista en Firestore el documento:
  - **Colección:** `user_roles_by_email`
  - **Document ID:** `sistemas@inteckno.com` *(exactamente en minúsculas)*
  - **Campos:**
    ```json
    {
      "email": "sistemas@inteckno.com",
      "role": "admin_sistemas",
      "userId": "USR-99",
      "updatedAt": "2026-11-20T00:00:00.000Z"
    }
    ```
- Una vez logueado como `sistemas@inteckno.com`, al editar o crear usuarios desde **Gestión Usuarios TI**, el ERP sincroniza automáticamente `users/{id}` + `user_roles_by_email/{email}` sin guardar nunca contraseñas.

---

## Paso 3: Orden Exacto de Despliegue Sincronizado

Ejecuta en este orden desde `C:\Users\david\OneDrive\Documents\inteckno-erp`:

```powershell
# 1. Compilar producción limpia
npm run build

# 2. (Opcional) Probar primero en canal preview antes de afectar producción
firebase hosting:channel:deploy preview-sprint-02

# 3. Desplegar Hosting y Reglas Zero-Trust de Firestore de forma sincronizada
firebase deploy --only hosting:inteckno,firestore:rules
```

*(Nota: si también usas índices nuevos o modificados, añade `,firestore:indexes`.)*

---

## Paso 4: Verificación Post-Despliegue

1. Abre `https://inteckno.web.app` en una **ventana de incógnito**.
2. Confirma que la pantalla solicita inicio de sesión y que en red **no** hay lecturas exitosas a Firestore antes de autenticarte (`permission-denied` o ausencia total de llamadas hasta hacer login).
3. Inicia sesión con `sistemas@inteckno.com` y la contraseña definida en Firebase Auth Console.
4. En **Gestión Usuarios TI**:
   - Verifica que en la pestaña **Auditoría** aparezca tu evento `user_login` persistido en Firestore (`audit_logs`).
   - Crea un usuario de prueba o edita un permiso en **Gobierno de Accesos RBAC** y comprueba en otra pestaña/dispositivo que el permiso cambia en tiempo real vía `rbac_policies/{roleId}`.
   - Verifica en **Firestore Console → Data → `users/*`** que ningún documento contiene el campo `password`.

---

## Paso 5: Limpieza de Documentos `users/*` Históricos (Recomendado)

Si en Firestore quedaron documentos antiguos dentro de `users/` que aún conservan el campo heredado `password` de versiones anteriores:
- En **Firestore Rules (`isValidUser`)**, cualquier actualización futura de esos documentos exige `!('password' in request.resource.data)`.
- Desde **Firebase Console → Firestore → `users/{id}`**, elimina manualmente el campo `password` de los documentos antiguos existentes para dejar la base de datos 100% libre de credenciales en texto plano.
