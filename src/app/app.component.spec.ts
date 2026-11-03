import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { provideRouter, Router } from '@angular/router';
import { of } from 'rxjs';

import { AppComponent } from './app.component';
import { Principal } from './security/data';
import { SECURITY_SERVICE, SecurityService, SecurityServiceImpl } from './security/security.service';
import { AUTH_SERVICE, AuthServiceImpl } from './service/auth.service';
import { USER_SERVICE } from './service/user.service';
import { FakeSecurityService, FakeUserService, user } from '../testing/fakes';

describe('AppComponent', () => {
  let fixture: ComponentFixture<AppComponent>;
  let securityService: FakeSecurityService;
  let authService: { signOut: jasmine.Spy };
  let router: Router;

  beforeEach(async () => {
    securityService = new FakeSecurityService();
    authService = {
      signOut: jasmine.createSpy('signOut').and.returnValue(of(true))
    };

    await TestBed.configureTestingModule({
      imports: [AppComponent],
      providers: [
        provideRouter([]),
        provideNoopAnimations(),
        { provide: SECURITY_SERVICE, useValue: securityService },
        { provide: AUTH_SERVICE, useValue: authService }
      ]
    }).compileComponents();

    router = TestBed.inject(Router);
    spyOn(router, 'navigateByUrl').and.resolveTo(true);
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
  });

  it('shows principal display name to authenticated user', () => {
    createComponent(new Principal('user-1', 'alice@example.com'));

    expect(text()).toContain('alice@example.com');
    expect(text()).not.toContain('Login');
  });

  it('renders Home link in header', () => {
    createComponent(null);

    const home = (fixture.nativeElement as HTMLElement)
      .querySelector('[aria-label="Home"]');

    expect(home).not.toBeNull();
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
    userService.findById.and.returnValue(of(user('user-1', 'alice@example.com', 'Alice')));

    await TestBed.configureTestingModule({
      imports: [AppComponent],
      providers: [
        provideRouter([]),
        provideNoopAnimations(),
        { provide: USER_SERVICE, useValue: userService },
        { provide: SECURITY_SERVICE, useClass: SecurityServiceImpl },
        { provide: AUTH_SERVICE, useClass: AuthServiceImpl }
      ]
    }).compileComponents();

    router = TestBed.inject(Router);
    securityService = TestBed.inject(SECURITY_SERVICE);
    spyOn(router, 'navigateByUrl').and.resolveTo(true);
    localStorage.setItem(TOKEN_KEY, 'user-1');
  });

  afterEach(() => {
    localStorage.clear();
  });

  it('restores the stored session and clears it on logout', () => {
    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();

    expect((fixture.nativeElement as HTMLElement).textContent).toContain('alice@example.com');

    fixture.componentInstance.logout();

    expect(localStorage.getItem(TOKEN_KEY)).toBeNull();
    let principal: Principal | null | undefined;
    securityService.current().subscribe(it => principal = it);
    expect(principal).toBeNull();
    expect(router.navigateByUrl).toHaveBeenCalledWith('/');
  });
});
