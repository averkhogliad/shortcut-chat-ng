import { TestBed } from '@angular/core/testing';
import {
  ActivatedRouteSnapshot,
  provideRouter,
  Router,
  RouterStateSnapshot,
} from '@angular/router';

import { HAS_AUTHORITY, HasAuthority, IsAnonymous, IsAuthorized } from './filters';
import { SECURITY_SERVICE } from './security.service';
import { Principal } from './data';
import { FakeSecurityService } from '../../testing/fakes';

describe('security guards', () => {
  let securityService: FakeSecurityService;
  let router: Router;

  const state = { url: '/chat' } as RouterStateSnapshot;

  function route(data: Record<string, unknown> = {}): ActivatedRouteSnapshot {
    return { data } as unknown as ActivatedRouteSnapshot;
  }

  function decide(
    guard: { canActivate: (route: ActivatedRouteSnapshot, state: RouterStateSnapshot) => any },
    snapshot: ActivatedRouteSnapshot = route(),
  ): boolean | undefined {
    let result: boolean | undefined;
    guard.canActivate(snapshot, state).subscribe((it: boolean) => (result = it));
    return result;
  }

  beforeEach(() => {
    securityService = new FakeSecurityService();

    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: SECURITY_SERVICE, useValue: securityService },
        IsAuthorized,
        IsAnonymous,
        HasAuthority,
      ],
    });

    router = TestBed.inject(Router);
    vi.spyOn(router, 'navigate').mockResolvedValue(true);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('IsAuthorized', () => {
    let guard: IsAuthorized;

    beforeEach(() => {
      guard = TestBed.inject(IsAuthorized);
    });

    it('allows an authenticated user', () => {
      securityService.setPrincipal(new Principal('user-1', 'a@a.com'));

      expect(decide(guard)).toBe(true);
      expect(router.navigate).not.toHaveBeenCalled();
    });

    it('redirects an anonymous user to login with return url', () => {
      securityService.setPrincipal(null);

      expect(decide(guard)).toBe(false);
      expect(router.navigate).toHaveBeenCalledWith(['/login'], {
        queryParams: { returnUrl: '/chat' },
      });
    });

    it('protects child routes the same way', () => {
      securityService.setPrincipal(null);

      let result: boolean | undefined;
      guard.canActivateChild(route(), state).subscribe((it) => (result = it));

      expect(result).toBe(false);
      expect(router.navigate).toHaveBeenCalledWith(['/login'], {
        queryParams: { returnUrl: '/chat' },
      });
    });
  });

  describe('IsAnonymous', () => {
    let guard: IsAnonymous;

    beforeEach(() => {
      guard = TestBed.inject(IsAnonymous);
    });

    it('allows an anonymous user', () => {
      securityService.setPrincipal(null);

      expect(decide(guard)).toBe(true);
      expect(router.navigate).not.toHaveBeenCalled();
    });

    it('redirects an authenticated user to the forbidden page', () => {
      securityService.setPrincipal(new Principal('user-1', 'a@a.com'));

      expect(decide(guard)).toBe(false);
      expect(router.navigate).toHaveBeenCalledWith(['/error/403']);
    });
  });

  describe('HasAuthority', () => {
    let guard: HasAuthority;

    beforeEach(() => {
      guard = TestBed.inject(HasAuthority);
    });

    it('redirects an anonymous user to login with return url', () => {
      securityService.setPrincipal(null);

      expect(decide(guard)).toBe(false);
      expect(router.navigate).toHaveBeenCalledWith(['/login'], {
        queryParams: { returnUrl: '/chat' },
      });
    });

    it('redirects a user without the required authority', () => {
      securityService.setPrincipal(new Principal('user-1', 'a@a.com', ['USER']));

      expect(decide(guard, route({ [HAS_AUTHORITY]: ['ADMIN'] }))).toBe(false);
      expect(router.navigate).toHaveBeenCalledWith(['/error/403']);
    });
  });
});
