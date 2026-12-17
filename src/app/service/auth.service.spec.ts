import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';

import { AUTH_SERVICE, AuthService, AuthServiceImpl } from './auth.service';
import { USER_SERVICE } from './user.service';
import {
  SECURITY_SERVICE,
  SecurityService,
  SecurityServiceImpl,
} from '../security/security.service';
import { Principal } from '../security/data';
import { FakeUserService, user } from '../../testing/fakes';

describe('AuthServiceImpl', () => {
  const TOKEN_KEY = 'token';

  let userService: FakeUserService;
  let securityService: SecurityService;
  let service: AuthService;

  beforeEach(() => {
    localStorage.clear();
    userService = new FakeUserService();

    TestBed.configureTestingModule({
      providers: [
        { provide: USER_SERVICE, useValue: userService },
        { provide: SECURITY_SERVICE, useClass: SecurityServiceImpl },
        { provide: AUTH_SERVICE, useClass: AuthServiceImpl },
      ],
    });
  });

  afterEach(() => {
    localStorage.clear();
  });

  function createService(): void {
    securityService = TestBed.inject(SECURITY_SERVICE);
    service = TestBed.inject(AUTH_SERVICE);
  }

  function currentPrincipal(): Principal | null | undefined {
    let principal: Principal | null | undefined;
    securityService.current().subscribe((it) => (principal = it));
    return principal;
  }

  it('clears the session when no token is stored', () => {
    createService();

    expect(currentPrincipal()).toBeNull();
  });

  it('restores the session from the stored token', () => {
    localStorage.setItem(TOKEN_KEY, 'user-1');
    userService.findById.mockReturnValue(of(user('user-1', 'alice@example.com', 'Alice')));

    createService();

    expect(userService.findById).toHaveBeenCalledWith('user-1');
    const principal = currentPrincipal();
    expect(principal?.accountId).toBe('user-1');
    expect(principal?.displayName).toBe('alice@example.com');
    expect(principal?.authorities).toEqual([]);
  });

  it('clears the session when stored token cannot be resolved', () => {
    localStorage.setItem(TOKEN_KEY, 'user-1');
    userService.findById.mockReturnValue(throwError(() => new Error('not found')));

    createService();

    expect(currentPrincipal()).toBeNull();
  });

  it('authorizes an existing user by email and stores the account id', () => {
    userService.findByEmail.mockReturnValue(of(user('user-1', 'a@a.com')));

    createService();

    let principal: Principal | undefined;
    service.authorizeByEmail('a@a.com').subscribe((it) => (principal = it));

    expect(userService.findByEmail).toHaveBeenCalledWith('a@a.com');
    expect(userService.create).not.toHaveBeenCalled();
    expect(principal?.accountId).toBe('user-1');
    expect(localStorage.getItem(TOKEN_KEY)).toBe('user-1');
  });

  it('creates a user when email lookup fails', () => {
    userService.findByEmail.mockReturnValue(throwError(() => new Error('not found')));
    userService.create.mockReturnValue(of(user('user-new', 'a@a.com', 'a@a.com')));

    createService();

    let principal: Principal | undefined;
    service.authorizeByEmail('a@a.com').subscribe((it) => (principal = it));

    expect(userService.create).toHaveBeenCalledWith(
      expect.objectContaining({ email: 'a@a.com', name: 'a@a.com' }),
    );
    expect(principal?.accountId).toBe('user-new');
    expect(localStorage.getItem(TOKEN_KEY)).toBe('user-new');
  });

  it('clears the session and removes the token on sign out', () => {
    localStorage.setItem(TOKEN_KEY, 'user-1');

    createService();

    let completed = false;
    service.signOut().subscribe(() => (completed = true));

    expect(completed).toBe(true);
    expect(localStorage.getItem(TOKEN_KEY)).toBeNull();
    expect(currentPrincipal()).toBeNull();
  });
});
