import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type {
  AuthRepository,
  AuthUserRecord,
  CreateSessionData,
  CreateUserData,
  SessionWithUserRecord,
} from "../src/modules/auth/auth.repository.js";
import { AuthService } from "../src/modules/auth/auth.service.js";
import type { PasswordHasher } from "../src/modules/auth/password.js";
import { EmailAlreadyRegisteredError } from "../src/shared/errors.js";

class FakeAuthRepository implements AuthRepository {
  duplicateRegistration = false;
  createdUser?: CreateUserData;
  async createUser(data: CreateUserData): Promise<void> {
    if (this.duplicateRegistration) {
      throw new EmailAlreadyRegisteredError();
    }
    this.createdUser = data;
  }
  async findUserByEmail(): Promise<AuthUserRecord | null> { return null; }
  async createSession(_data: CreateSessionData): Promise<void> { throw new Error("Not used"); }
  async findSessionWithUser(): Promise<SessionWithUserRecord | null> { return null; }
  async rotateRefreshToken(): Promise<boolean> { return false; }
  async revokeSession(): Promise<void> { throw new Error("Not used"); }
}

const passwordHasher: PasswordHasher = {
  async hash() { return "encoded-argon2id-hash"; },
  async verify() { return false; },
};

function registrationInput() {
  return {
    firstName: "Ahamed",
    lastName: "Mohamed",
    email: "ahamed@example.com",
    password: "  Keep this password exact 🔐  ",
  };
}

describe("AuthService registration", () => {
  it("hashes the exact submitted password before creating the user", async () => {
    const repository = new FakeAuthRepository();
    let receivedPassword: string | undefined;
    const service = new AuthService(repository, {
      ...passwordHasher,
      async hash(password) {
        receivedPassword = password;
        return "encoded-argon2id-hash";
      },
    });

    await service.register(registrationInput());

    assert.equal(receivedPassword, registrationInput().password);
    assert.equal(repository.createdUser?.passwordHash, "encoded-argon2id-hash");
  });

  it("returns generically for an existing account after equalizing password-hashing work", async () => {
    const repository = new FakeAuthRepository();
    repository.duplicateRegistration = true;
    let hashCalled = false;
    const service = new AuthService(repository, {
      ...passwordHasher,
      async hash() {
        hashCalled = true;
        return "encoded-argon2id-hash";
      },
    });

    await service.register(registrationInput());

    assert.equal(hashCalled, true);
    assert.equal(repository.createdUser, undefined);
  });

});
