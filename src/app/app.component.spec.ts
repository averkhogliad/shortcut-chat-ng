import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { provideRouter, Router } from '@angular/router';
import { of } from 'rxjs';

import { AppComponent } from './app.component';
import { Principal } from './security/data';
import { SECURITY_SERVICE } from './security/security.service';
import { AUTH_SERVICE } from './service/auth.service';
import { FakeSecurityService } from '../testing/fakes';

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
