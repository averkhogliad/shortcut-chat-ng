import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { of, Subject } from 'rxjs';
import { type Mock } from 'vitest';

import { LoginPageComponent } from './login-page.component';
import { Principal } from '../../security/data';
import {
  SECURITY_SERVICE,
  SecurityService,
  SecurityServiceImpl,
} from '../../security/security.service';
import { AUTH_SERVICE, AuthServiceImpl } from '../../service/auth.service';
import { USER_SERVICE } from '../../service/user.service';
import { FakeSecurityService, FakeUserService, user } from '../../../testing/fakes';

describe('LoginPageComponent', () => {
  let fixture: ComponentFixture<LoginPageComponent>;
  let component: LoginPageComponent;
  let securityService: FakeSecurityService;
  let authService: { authorizeByEmail: Mock };
  let router: Router;

  beforeEach(async () => {
    securityService = new FakeSecurityService();
    authService = {
      authorizeByEmail: vi.fn(),
    };

    await TestBed.configureTestingModule({
      imports: [LoginPageComponent],
      providers: [
        provideRouter([]),
        { provide: SECURITY_SERVICE, useValue: securityService },
        { provide: AUTH_SERVICE, useValue: authService },
      ],
    }).compileComponents();

    router = TestBed.inject(Router);
    vi.spyOn(router, 'navigate').mockResolvedValue(true);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  function createComponent(principal: Principal | null = null): void {
    securityService.setPrincipal(principal);
    fixture = TestBed.createComponent(LoginPageComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }

  function emailInput(): HTMLInputElement {
    return fixture.nativeElement.querySelector('#email') as HTMLInputElement;
  }

  function loginButton(): HTMLButtonElement {
    return fixture.nativeElement.querySelector('button') as HTMLButtonElement;
  }

  function enterEmail(value: string): void {
    emailInput().value = value;
    fixture.detectChanges();
  }

  it('disables Login for empty and malformed email', () => {
    createComponent();

    const button = loginButton();
    expect(button.disabled).toBe(true);

    enterEmail('not-an-email');
    expect(button.disabled).toBe(true);
  });

  it('enables Login for valid email', () => {
    createComponent();

    enterEmail('a@a.com');

    expect(loginButton().disabled).toBe(false);
  });

  it('authorizes entered email and clears the field', () => {
    authService.authorizeByEmail.mockReturnValue(new Subject<Principal>());
    createComponent();
    enterEmail('a@a.com');

    loginButton().click();

    expect(authService.authorizeByEmail).toHaveBeenCalledWith('a@a.com');
    expect(component.process()).toBe(true);
    expect(emailInput().value).toBe('');
  });

  it('navigates to the chat prototype after successful login', () => {
    const result = new Subject<Principal>();
    authService.authorizeByEmail.mockReturnValue(result);
    createComponent();
    enterEmail('a@a.com');
    loginButton().click();

    result.next(new Principal('user-1', 'a@a.com'));

    expect(router.navigate).toHaveBeenCalledWith(['/test']);
  });

  it('shows an alert and unlocks the form when login fails', () => {
    const result = new Subject<Principal>();
    authService.authorizeByEmail.mockReturnValue(result);
    vi.spyOn(window, 'alert').mockImplementation(() => undefined);
    createComponent();
    enterEmail('a@a.com');
    loginButton().click();

    result.error(new Error('login failed'));

    expect(window.alert).toHaveBeenCalledWith('Authentication failed');
    expect(component.process()).toBe(false);
    expect(loginButton().disabled).toBe(false);
  });

  it('redirects authenticated user home', () => {
    createComponent(new Principal('user-1', 'a@a.com'));

    expect(router.navigate).toHaveBeenCalledWith(['/']);
  });
});

describe('LoginPageComponent with AuthServiceImpl', () => {
  const TOKEN_KEY = 'token';

  let fixture: ComponentFixture<LoginPageComponent>;
  let router: Router;
  let securityService: SecurityService;
  let userService: FakeUserService;

  beforeEach(async () => {
    localStorage.clear();
    userService = new FakeUserService();
    userService.findByEmail.mockReturnValue(of(user('user-1', 'a@a.com')));

    await TestBed.configureTestingModule({
      imports: [LoginPageComponent],
      providers: [
        provideRouter([]),
        { provide: USER_SERVICE, useValue: userService },
        { provide: SECURITY_SERVICE, useClass: SecurityServiceImpl },
        { provide: AUTH_SERVICE, useClass: AuthServiceImpl },
      ],
    }).compileComponents();

    router = TestBed.inject(Router);
    securityService = TestBed.inject(SECURITY_SERVICE);
    vi.spyOn(router, 'navigate').mockResolvedValue(true);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it('authenticates the entered email and stores the session', () => {
    fixture = TestBed.createComponent(LoginPageComponent);
    fixture.detectChanges();

    const input = fixture.nativeElement.querySelector('#email') as HTMLInputElement;
    input.value = 'a@a.com';
    fixture.detectChanges();
    (fixture.nativeElement.querySelector('button') as HTMLButtonElement).click();

    expect(userService.findByEmail).toHaveBeenCalledWith('a@a.com');
    expect(localStorage.getItem(TOKEN_KEY)).toBe('user-1');

    let principal: Principal | null | undefined;
    securityService.current().subscribe((it) => (principal = it));
    expect(principal?.accountId).toBe('user-1');
    expect(router.navigate).toHaveBeenCalledWith(['/test']);
  });
});
