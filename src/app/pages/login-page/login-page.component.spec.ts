import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { provideRouter, Router } from '@angular/router';
import { Subject } from 'rxjs';

import { LoginPageComponent } from './login-page.component';
import { Principal } from '../../security/data';
import { SECURITY_SERVICE } from '../../security/security.service';
import { AUTH_SERVICE } from '../../service/auth.service';
import { FakeSecurityService } from '../../../testing/fakes';

describe('LoginPageComponent', () => {
  let fixture: ComponentFixture<LoginPageComponent>;
  let component: LoginPageComponent;
  let securityService: FakeSecurityService;
  let authService: { authorizeByEmail: jasmine.Spy };
  let router: Router;

  beforeEach(async () => {
    securityService = new FakeSecurityService();
    authService = {
      authorizeByEmail: jasmine.createSpy('authorizeByEmail')
    };

    await TestBed.configureTestingModule({
      imports: [LoginPageComponent],
      providers: [
        provideRouter([]),
        provideNoopAnimations(),
        { provide: SECURITY_SERVICE, useValue: securityService },
        { provide: AUTH_SERVICE, useValue: authService }
      ]
    }).compileComponents();

    router = TestBed.inject(Router);
    spyOn(router, 'navigate').and.resolveTo(true);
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
    expect(button.disabled).toBeTrue();

    enterEmail('not-an-email');
    expect(button.disabled).toBeTrue();
  });

  it('enables Login for valid email', () => {
    createComponent();

    enterEmail('a@a.com');

    expect(loginButton().disabled).toBeFalse();
  });

  it('authorizes entered email and clears the field', () => {
    authService.authorizeByEmail.and.returnValue(new Subject<Principal>());
    createComponent();
    enterEmail('a@a.com');

    loginButton().click();

    expect(authService.authorizeByEmail).toHaveBeenCalledWith('a@a.com');
    expect(component.process()).toBeTrue();
    expect(emailInput().value).toBe('');
  });

  it('navigates to the chat prototype after successful login', () => {
    const result = new Subject<Principal>();
    authService.authorizeByEmail.and.returnValue(result);
    createComponent();
    enterEmail('a@a.com');
    loginButton().click();

    result.next(new Principal('user-1', 'a@a.com'));

    expect(router.navigate).toHaveBeenCalledWith(['/test']);
  });

  it('shows an alert and unlocks the form when login fails', () => {
    const result = new Subject<Principal>();
    authService.authorizeByEmail.and.returnValue(result);
    spyOn(window, 'alert');
    createComponent();
    enterEmail('a@a.com');
    loginButton().click();

    result.error(new Error('login failed'));

    expect(window.alert).toHaveBeenCalledWith('Authentication failed');
    expect(component.process()).toBeFalse();
    expect(loginButton().disabled).toBeFalse();
  });

  it('redirects authenticated user home', () => {
    createComponent(new Principal('user-1', 'a@a.com'));

    expect(router.navigate).toHaveBeenCalledWith(['/']);
  });
});
