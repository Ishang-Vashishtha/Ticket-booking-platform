import { AuthService } from '../../src/services/impl/AuthService';
import { IUserRepository } from '../../src/repositories/interfaces/IUserRepository';
import { IPasswordHasher } from '../../src/services/interfaces/IPasswordHasher';
import { ITokenService } from '../../src/services/interfaces/ITokenService';
import { ConflictError, UnauthorizedError } from '../../src/domain/errors/AppError';
import { User } from '../../src/domain/entities/User';

describe('AuthService', () => {
  let userRepository: jest.Mocked<IUserRepository>;
  let passwordHasher: jest.Mocked<IPasswordHasher>;
  let tokenService: jest.Mocked<ITokenService>;
  let authService: AuthService;

  const sampleUser: User = {
    id: '11111111-1111-4111-8111-111111111111',
    name: 'Alice Smith',
    email: 'alice@example.com',
    passwordHash: '$2a$10$hashedvalue',
    role: 'user',
    createdAt: new Date('2026-01-01T00:00:00Z'),
    updatedAt: new Date('2026-01-01T00:00:00Z'),
  };

  beforeEach(() => {
    userRepository = {
      create: jest.fn(),
      findByEmail: jest.fn(),
      findById: jest.fn(),
    };
    passwordHasher = {
      hash: jest.fn(),
      compare: jest.fn(),
    };
    tokenService = {
      sign: jest.fn(),
      verify: jest.fn(),
    };
    authService = new AuthService(userRepository, passwordHasher, tokenService);
  });

  describe('register', () => {
    it('normalizes email, hashes password, assigns user role, and returns public user with token', async () => {
      userRepository.findByEmail.mockResolvedValue(null);
      passwordHasher.hash.mockResolvedValue('$2a$10$hashedvalue');
      userRepository.create.mockResolvedValue(sampleUser);
      tokenService.sign.mockReturnValue('signed-jwt-token');

      const result = await authService.register({
        name: '  Alice Smith  ',
        email: '  Alice@Example.COM  ',
        password: 'Password123',
      });

      expect(userRepository.findByEmail).toHaveBeenCalledWith('alice@example.com');
      expect(passwordHasher.hash).toHaveBeenCalledWith('Password123');
      expect(userRepository.create).toHaveBeenCalledWith({
        name: 'Alice Smith',
        email: 'alice@example.com',
        passwordHash: '$2a$10$hashedvalue',
        role: 'user',
      });
      expect(tokenService.sign).toHaveBeenCalledWith({
        sub: sampleUser.id,
        email: sampleUser.email,
        role: 'user',
      });
      expect(result.token).toBe('signed-jwt-token');
      expect(result.user).not.toHaveProperty('passwordHash');
      expect(result.user.role).toBe('user');
    });

    it('throws ConflictError if email already exists', async () => {
      userRepository.findByEmail.mockResolvedValue(sampleUser);

      await expect(
        authService.register({
          name: 'Alice Smith',
          email: 'alice@example.com',
          password: 'Password123',
        }),
      ).rejects.toThrow(ConflictError);

      expect(userRepository.create).not.toHaveBeenCalled();
    });
  });

  describe('login', () => {
    it('authenticates valid credentials and returns public user with token', async () => {
      userRepository.findByEmail.mockResolvedValue(sampleUser);
      passwordHasher.compare.mockResolvedValue(true);
      tokenService.sign.mockReturnValue('login-jwt-token');

      const result = await authService.login({
        email: 'ALICE@example.com',
        password: 'Password123',
      });

      expect(userRepository.findByEmail).toHaveBeenCalledWith('alice@example.com');
      expect(passwordHasher.compare).toHaveBeenCalledWith('Password123', sampleUser.passwordHash);
      expect(result.token).toBe('login-jwt-token');
      expect(result.user).not.toHaveProperty('passwordHash');
    });

    it('throws UnauthorizedError when user does not exist', async () => {
      userRepository.findByEmail.mockResolvedValue(null);

      await expect(
        authService.login({
          email: 'nobody@example.com',
          password: 'Password123',
        }),
      ).rejects.toThrow(UnauthorizedError);
    });

    it('throws UnauthorizedError when password is incorrect', async () => {
      userRepository.findByEmail.mockResolvedValue(sampleUser);
      passwordHasher.compare.mockResolvedValue(false);

      await expect(
        authService.login({
          email: 'alice@example.com',
          password: 'WrongPassword1',
        }),
      ).rejects.toThrow(UnauthorizedError);
    });
  });
});
