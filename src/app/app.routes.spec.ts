import { fakeAsync, TestBed, tick } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { provideRouter, Router, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { of } from 'rxjs';

import { routes } from './app.routes';
import { Principal } from './security/data';
import { IsAuthorized } from './security/filters';
import { SECURITY_SERVICE } from './security/security.service';
import { AUTH_SERVICE } from './service/auth.service';
import { CHAT_SERVICE } from './service/chat.service';
import { ChatPageComponent } from './pages/chat-page/chat-page.component';
import { ChatViewPageComponent } from './pages/chat-page/chat-view-page/chat-view-page.component';
import { Error404Component } from './pages/error404/error404.component';
import { FakeChatService, FakeSecurityService, chat, slice } from '../testing/fakes';

describe('application routes', () => {
  let securityService: FakeSecurityService;
  let chatService: FakeChatService;
  let authService: { authorizeByEmail: jasmine.Spy };
  let router: Router;

  beforeEach(async () => {
    securityService = new FakeSecurityService();
    chatService = new FakeChatService();
    authService = { authorizeByEmail: jasmine.createSpy('authorizeByEmail') };

    await TestBed.configureTestingModule({
      providers: [
        provideRouter(routes, withComponentInputBinding()),
        provideNoopAnimations(),
        { provide: IsAuthorized },
        { provide: SECURITY_SERVICE, useValue: securityService },
        { provide: CHAT_SERVICE, useValue: chatService },
        { provide: AUTH_SERVICE, useValue: authService }
      ]
    }).compileComponents();

    router = TestBed.inject(Router);
  });

  it('redirects an anonymous user from chat to login with the return url', fakeAsync(() => {
    securityService.setPrincipal(null);

    router.navigateByUrl('/chat');
    tick();

    expect(router.parseUrl(router.url).queryParams['returnUrl']).toBe('/chat');
  }));

  it('opens the chat list for an authenticated user', async () => {
    securityService.setPrincipal(new Principal('user-1', 'a@a.com'));
    chatService.list.and.returnValue(of(slice([chat('chat-1', 'General')])));

    const harness = await RouterTestingHarness.create('/chat');

    expect(harness.routeDebugElement?.componentInstance).toEqual(jasmine.any(ChatPageComponent));
  });

  it('opens chat details for the route chat id', async () => {
    securityService.setPrincipal(new Principal('user-1', 'a@a.com'));
    chatService.details.and.returnValue(of(chat('chat-1', 'General')));

    const harness = await RouterTestingHarness.create('/chat/chat-1');

    const view = harness.routeDebugElement?.query(By.directive(ChatViewPageComponent));
    expect(view?.componentInstance).toEqual(jasmine.any(ChatViewPageComponent));
    expect(chatService.details).toHaveBeenCalledWith('chat-1');
  });

  it('opens the not found page for an unknown url', async () => {
    const harness = await RouterTestingHarness.create('/no-such-page');

    expect(harness.routeDebugElement?.componentInstance).toEqual(jasmine.any(Error404Component));
  });
});
