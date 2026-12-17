import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { of } from 'rxjs';
import { type Mock } from 'vitest';

import { AppComponent } from './app.component';
import { Principal } from './security/data';
import {
  SECURITY_SERVICE,
  SecurityService,
  SecurityServiceImpl,
} from './security/security.service';
import { AUTH_SERVICE, AuthServiceImpl } from './service/auth.service';
import { USER_SERVICE } from './service/user.service';
import { FakeSecurityService, FakeUserService, user } from '../testing/fakes';

describe('AppComponent', () => {
  let fixture: ComponentFixture<AppComponent>;
  let securityService: FakeSecurityService;
  let authService: { signOut: Mock };
  let router: Router;

  beforeEach(async () => {
    securityService = new FakeSecurityService();
    authService = {
      signOut: vi.fn().mockReturnValue(of(true)),
    };

    await TestBed.configureTestingModule({
      imports: [AppComponent],
      providers: [
        provideRouter([]),
        { provide: SECURITY_SERVICE, useValue: securityService },
        { provide: AUTH_SERVICE, useValue: authService },
      ],
    }).compileComponents();

    router = TestBed.inject(Router);
    vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  function createComponent(principal: Principal | null): void {
    securityService.setPrincipal(principal);
    fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();
  }

  function text(): string {
    return (fixture.nativeElement as HTMLElement).textContent ?? '';
  }

  it('shows Login action to anonymous user', () => {
    createComponent(null);

    expect(text()).toContain('Login');
    const login = (fixture.nativeElement as HTMLElement).querySelector('a[href="/login"]');
    expect(login).not.toBeNull();
  });

  it('shows principal display name to authenticated user', () => {
    createComponent(new Principal('user-1', 'alice@example.com'));

    expect(text()).toContain('alice@example.com');
    expect(text()).not.toContain('Login');
  });

  it('renders Home link in header', () => {
    createComponent(null);

    const home = (fixture.nativeElement as HTMLElement).querySelector('[aria-label="Home"]');

    expect(home).not.toBeNull();
    expect(home?.getAttribute('href')).toBe('/');
  });

  it('signs out and navigates home on logout', () => {
    createComponent(new Principal('user-1', 'alice@example.com'));

    fixture.componentInstance.logout();

    expect(authService.signOut).toHaveBeenCalled();
    expect(router.navigateByUrl).toHaveBeenCalledWith('/');
  });
});

describe('AppComponent with AuthServiceImpl', () => {
  const TOKEN_KEY = 'token';

  let router: Router;
  let securityService: SecurityService;
  let userService: FakeUserService;

  beforeEach(async () => {
    localStorage.clear();
    userService = new FakeUserService();
    userService.findById.mockReturnValue(of(user('user-1', 'alice@example.com', 'Alice')));

    await TestBed.configureTestingModule({
      imports: [AppComponent],
      providers: [
        provideRouter([]),
        { provide: USER_SERVICE, useValue: userService },
        { provide: SECURITY_SERVICE, useClass: SecurityServiceImpl },
        { provide: AUTH_SERVICE, useClass: AuthServiceImpl },
      ],
    }).compileComponents();

    router = TestBed.inject(Router);
    securityService = TestBed.inject(SECURITY_SERVICE);
    vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    localStorage.setItem(TOKEN_KEY, 'user-1');
  });

  afterEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it('restores the stored session and clears it on logout', () => {
    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();

    expect((fixture.nativeElement as HTMLElement).textContent).toContain('alice@example.com');

    fixture.componentInstance.logout();

    expect(localStorage.getItem(TOKEN_KEY)).toBeNull();
    let principal: Principal | null | undefined;
    securityService.current().subscribe((it) => (principal = it));
    expect(principal).toBeNull();
    expect(router.navigateByUrl).toHaveBeenCalledWith('/');
  });
});
