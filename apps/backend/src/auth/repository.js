export class AuthRepository {
  constructor(pool) {
    this.pool = pool;
  }

  async findByEmail(email) {
    const { rows } = await this.pool.query(
      "SELECT id,name,email,password_hash,role,created_at,updated_at FROM users WHERE lower(email)=lower($1)",
      [email],
    );
    return rows[0] ?? null;
  }

  async findById(id) {
    const { rows } = await this.pool.query(
      "SELECT id,name,email,role,created_at,updated_at FROM users WHERE id=$1",
      [id],
    );
    return rows[0] ?? null;
  }

  async createUser({ name, email, passwordHash }) {
    const { rows } = await this.pool.query(
      `INSERT INTO users(name,email,password_hash,role)
       VALUES ($1,$2,$3,'fan')
       RETURNING id,name,email,role,created_at,updated_at`,
      [name, email, passwordHash],
    );
    return rows[0];
  }

  async createSession({ userId, tokenHash, expiresAt }) {
    const { rows } = await this.pool.query(
      `INSERT INTO auth_sessions(user_id,token_hash,expires_at)
       VALUES ($1,$2,$3)
       RETURNING id`,
      [userId, tokenHash, expiresAt],
    );
    return rows[0];
  }

  async findActiveSession({ tokenHash }) {
    const { rows } = await this.pool.query(
      `SELECT s.id,s.user_id,s.expires_at,u.name,u.email,u.role,u.created_at,u.updated_at
       FROM auth_sessions s JOIN users u ON u.id=s.user_id
       WHERE s.token_hash=$1 AND s.revoked_at IS NULL AND s.expires_at > now()`,
      [tokenHash],
    );
    return rows[0] ?? null;
  }

  async revokeSession(tokenHash) {
    await this.pool.query(
      "UPDATE auth_sessions SET revoked_at=now() WHERE token_hash=$1 AND revoked_at IS NULL",
      [tokenHash],
    );
  }

  async revokeSessionById(id) {
    await this.pool.query(
      "UPDATE auth_sessions SET revoked_at=now() WHERE id=$1 AND revoked_at IS NULL",
      [id],
    );
  }
}
