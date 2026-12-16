import { MODULES, validateConfig, validateCredentials, validateTicket, validateProduct, encodeFields, decodeDocument } from './domain.js';

export class ApiError extends Error {
  constructor(code, message) { super(message); this.name = 'ApiError'; this.code = code; }
}
const messages = {
  INVALID_LOGIN_CREDENTIALS: 'Correo o contraseña incorrectos.',
  INVALID_PASSWORD: 'Correo o contraseña incorrectos.', EMAIL_NOT_FOUND: 'Correo o contraseña incorrectos.',
  USER_DISABLED: 'El acceso de esta cuenta está deshabilitado.',
  TOO_MANY_ATTEMPTS_TRY_LATER: 'Demasiados intentos. Espera unos minutos.',
  OPERATION_NOT_ALLOWED: 'Habilita Correo/contraseña en Firebase Authentication.',
  PERMISSION_DENIED: 'Acceso denegado. Revisa el usuario y las reglas de Firestore.',
  UNAUTHENTICATED: 'Tu sesión terminó. Vuelve a iniciar sesión.',
  TOKEN_EXPIRED: 'Tu sesión terminó. Vuelve a iniciar sesión.',
  INVALID_REFRESH_TOKEN: 'Tu sesión terminó. Vuelve a iniciar sesión.',
  USER_NOT_FOUND: 'Tu sesión terminó. Vuelve a iniciar sesión.',
  ALREADY_EXISTS: 'Ese código ya existe. Usa uno diferente.',
  FAILED_PRECONDITION: 'El registro cambió o falta configurar Firestore. Actualiza la lista y revisa la base.',
  NOT_FOUND: 'No se encontró el registro o la base de datos.',
  RESOURCE_EXHAUSTED: 'Se alcanzó una cuota de Firebase. Intenta más tarde.',
};
const segment = (value) => {
  if (typeof value !== 'string' || !value || value.includes('/') || value === '.' || value === '..')
    throw new Error('Identificador no válido.');
  return encodeURIComponent(value);
};

export class FirebaseService {
  constructor(config, { fetcher = globalThis.fetch, now = () => Date.now(), timeoutMs = 20000 } = {}) {
    this.config = validateConfig(config); this.fetcher = fetcher; this.now = now;
    this.timeoutMs = timeoutMs; this.session = null; this.generation = 0;
  }
  get signedIn() { return Boolean(this.session); }
  async request(url, { method = 'GET', body, token, form = false } = {}) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const response = await this.fetcher(url, {
        method, signal: controller.signal,
        headers: { 'Content-Type': form ? 'application/x-www-form-urlencoded' : 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        ...(body !== undefined ? { body: form ? body : JSON.stringify(body) } : {}),
      });
      const raw = await response.text();
      let data;
      try { data = raw ? JSON.parse(raw) : {}; } catch { throw new ApiError('BAD_RESPONSE', 'El servidor no devolvió una respuesta válida.'); }
      if (!response.ok) {
        const code = data?.error?.status || String(data?.error?.message || 'SERVER_ERROR').split(' : ')[0];
        throw new ApiError(code, messages[code] || 'No se completó la operación. Revisa la configuración y vuelve a intentar.');
      }
      return data;
    } catch (error) {
      if (error instanceof ApiError) throw error;
      if (error.name === 'AbortError') throw new ApiError('TIMEOUT', 'La solicitud tardó demasiado. Actualiza la lista antes de repetir una escritura.');
      throw new ApiError('NETWORK', 'No hay conexión con Firebase. Revisa tu conexión a internet.');
    } finally { clearTimeout(timer); }
  }
  async login(email, password) {
    const credentials = validateCredentials(email, password);
    this.logout();
    const generation = this.generation;
    const data = await this.request(`https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${this.config.apiKey}`,
      { method: 'POST', body: { ...credentials, returnSecureToken: true } });
    if (generation !== this.generation) throw new ApiError('CANCELLED', 'Operación cancelada.');
    if (!data.idToken || !data.refreshToken || !data.localId || !Number(data.expiresIn))
      throw new ApiError('BAD_RESPONSE', 'Respuesta de autenticación incompleta.');
    segment(data.localId);
    this.session = { uid: data.localId, email: data.email || credentials.email, idToken: data.idToken,
      refreshToken: data.refreshToken, expiresAt: this.now() + Number(data.expiresIn) * 1000 };
    return { uid: this.session.uid, email: this.session.email };
  }
  logout() { this.generation++; this.session = null; }
  async token() {
    if (!this.session) throw new ApiError('UNAUTHENTICATED', messages.UNAUTHENTICATED);
    if (this.now() < this.session.expiresAt - 60000) return this.session.idToken;
    const session = this.session, generation = this.generation;
    try {
      const data = await this.request(`https://securetoken.googleapis.com/v1/token?key=${this.config.apiKey}`,
        { method: 'POST', form: true, body: `grant_type=refresh_token&refresh_token=${encodeURIComponent(session.refreshToken)}` });
      if (generation !== this.generation) throw new ApiError('CANCELLED', 'Operación cancelada.');
      if (!data.id_token || !data.refresh_token || data.user_id !== session.uid || !Number(data.expires_in))
        throw new ApiError('BAD_RESPONSE', 'No se pudo renovar la sesión.');
      this.session = { ...session, idToken: data.id_token, refreshToken: data.refresh_token,
        expiresAt: this.now() + Number(data.expires_in) * 1000 };
      return data.id_token;
    } catch (error) {
      if (generation === this.generation && !['NETWORK', 'TIMEOUT'].includes(error.code)) this.logout();
      throw error;
    }
  }
  async context(module) {
    if (!MODULES.includes(module)) throw new Error('Módulo no válido.');
    const generation = this.generation, token = await this.token();
    if (generation !== this.generation || !this.session) throw new ApiError('CANCELLED', 'Operación cancelada.');
    const url = `https://firestore.googleapis.com/v1/projects/${this.config.projectId}/databases/(default)/documents/users/${segment(this.session.uid)}/${module}`;
    return { url, token, generation };
  }
  verifySession(generation) {
    if (generation !== this.generation) throw new ApiError('CANCELLED', 'Operación cancelada.');
  }
  async list(module, pageToken = '') {
    const context = await this.context(module);
    const data = await this.request(`${context.url}?pageSize=50${pageToken ? `&pageToken=${encodeURIComponent(pageToken)}` : ''}`, { token: context.token });
    this.verifySession(context.generation);
    return { records: (data.documents || []).map(decodeDocument), nextPageToken: data.nextPageToken || '' };
  }
  async save(module, raw, existing = null) {
    if (!MODULES.includes(module)) throw new Error('Módulo no válido.');
    const values = module === 'tickets' ? validateTicket(raw) : validateProduct(raw);
    if (existing && (!existing.id || !existing.updateTime)) throw new Error('Actualiza la lista antes de editar.');
    if (module === 'productos' && existing && values.codigo !== existing.id)
      throw new Error('El código de un producto existente no se puede cambiar.');
    const context = await this.context(module);
    const fields = encodeFields(values);
    let url = context.url, method = 'POST';
    if (existing) {
      method = 'PATCH';
      url += `/${segment(existing.id)}?currentDocument.updateTime=${encodeURIComponent(existing.updateTime)}`;
      url += Object.keys(values).map(key => `&updateMask.fieldPaths=${encodeURIComponent(key)}`).join('');
    } else if (module === 'productos') url += `?documentId=${segment(values.codigo)}`;
    const data = await this.request(url, { method, body: { fields }, token: context.token });
    this.verifySession(context.generation);
    return decodeDocument(data);
  }
  async remove(module, existing) {
    if (!existing?.updateTime) throw new Error('Actualiza la lista antes de borrar.');
    const context = await this.context(module);
    await this.request(`${context.url}/${segment(existing.id)}?currentDocument.updateTime=${encodeURIComponent(existing.updateTime)}`,
      { method: 'DELETE', token: context.token });
    this.verifySession(context.generation);
  }
}
