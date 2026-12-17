import { HttpErrorResponse, HttpEvent, HttpHandler, HttpRequest } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { Observable, throwError } from 'rxjs';
import { type Mock } from 'vitest';

import { HttpSecurityInterceptor } from './HttpSecurityInterceptor';
import { SECURITY_SERVICE } from '../security/security.service';
import { FakeSecurityService } from '../../testing/fakes';

describe('HttpSecurityInterceptor', () => {
  let securityService: FakeSecurityService;
  let router: { navigateByUrl: Mock };
  let interceptor: HttpSecurityInterceptor;

  function handlerFailingWith(error: unknown): HttpHandler {
    return {
      handle: (): Observable<HttpEvent<unknown>> => throwError(() => error),
    } as HttpHandler;
  }

  function run(error: unknown): { next: boolean; error: boolean; reason?: unknown } {
    const result = { next: false, error: false } as {
      next: boolean;
      error: boolean;
      reason?: unknown;
    };

    interceptor.intercept({} as HttpRequest<unknown>, handlerFailingWith(error)).subscribe({
      next: () => (result.next = true),
      error: (reason) => {
        result.error = true;
        result.reason = reason;
      },
    });

    return result;
  }

  beforeEach(() => {
    securityService = new FakeSecurityService();
    router = { navigateByUrl: vi.fn() };
    TestBed.configureTestingModule({
      providers: [
        { provide: Router, useValue: router },
        { provide: SECURITY_SERVICE, useValue: securityService },
        HttpSecurityInterceptor,
      ],
    });
    interceptor = TestBed.inject(HttpSecurityInterceptor);
  });

  it('clears the session and opens the 401 page', () => {
    const result = run(new HttpErrorResponse({ status: 401 }));

    expect(securityService.clear).toHaveBeenCalled();
    expect(router.navigateByUrl).toHaveBeenCalledWith('error/401');
    expect(result.next).toBe(false);
    expect(result.error).toBe(false);
  });

  it('opens the 403 page without clearing the session', () => {
    const result = run(new HttpErrorResponse({ status: 403 }));

    expect(securityService.clear).not.toHaveBeenCalled();
    expect(router.navigateByUrl).toHaveBeenCalledWith('error/403');
    expect(result.next).toBe(false);
    expect(result.error).toBe(false);
  });

  it('propagates other errors to the caller', () => {
    const error = new HttpErrorResponse({ status: 500 });
    const result = run(error);

    expect(router.navigateByUrl).not.toHaveBeenCalled();
    expect(result.error).toBe(true);
    expect(result.reason).toBe(error);
  });

  it('propagates non-HTTP errors', () => {
    const error = new Error('boom');
    const result = run(error);

    expect(result.error).toBe(true);
    expect(result.reason).toBe(error);
  });
});
