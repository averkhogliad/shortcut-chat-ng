import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';

import { CHAT_SERVICE, ChatService, ChatServiceImpl } from './chat.service';
import {
  SECURITY_SERVICE,
  SecurityService,
  SecurityServiceImpl,
} from '../security/security.service';
import { Principal } from '../security/data';
import { environment } from '../../environments/environment';
import { chat, message, slice } from '../../testing/fakes';

describe('ChatServiceImpl', () => {
  let service: ChatService;
  let securityService: SecurityService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        { provide: CHAT_SERVICE, useClass: ChatServiceImpl },
        { provide: SECURITY_SERVICE, useClass: SecurityServiceImpl },
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    });

    securityService = TestBed.inject(SECURITY_SERVICE);
    securityService.authenticate(new Principal('user-1', 'a@a.com')).subscribe();
    service = TestBed.inject(CHAT_SERVICE);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
  });

  it('loads the first page of chats with user identity', () => {
    service.list().subscribe();

    const request = http.expectOne(`${environment.services.chats}/chats`);
    expect(request.request.method).toBe('GET');
    expect(request.request.params.has('lastId')).toBe(false);
    expect(request.request.headers.get(environment.security.header)).toBe('user-1');
    request.flush(slice([]));
  });

  it('loads the next page of chats by cursor', () => {
    service.list('chat-1').subscribe();

    const request = http.expectOne(
      (it) =>
        it.url === `${environment.services.chats}/chats` && it.params.get('lastId') === 'chat-1',
    );
    request.flush(slice([]));
  });

  it('loads chat details', () => {
    service.details('chat-1').subscribe();

    const request = http.expectOne(`${environment.services.chats}/chats/chat-1`);
    expect(request.request.method).toBe('GET');
    expect(request.request.headers.get(environment.security.header)).toBe('user-1');
    request.flush(chat('chat-1'));
  });

  it('loads chat messages', () => {
    service.messages('chat-1').subscribe();

    const request = http.expectOne(
      (it) =>
        it.url === `${environment.services.messages}/messages` &&
        it.params.get('chat') === 'chat-1' &&
        !it.params.has('lastId'),
    );
    expect(request.request.headers.get(environment.security.header)).toBe('user-1');
    request.flush(slice([]));
  });

  it('loads the next page of messages by cursor', () => {
    service.messages('chat-1', 'message-1').subscribe();

    const request = http.expectOne(
      (it) =>
        it.url === `${environment.services.messages}/messages` &&
        it.params.get('chat') === 'chat-1' &&
        it.params.get('lastId') === 'message-1',
    );
    request.flush(slice([]));
  });

  it('posts a message without an author', () => {
    service.sendMessage('chat-1', 'hello').subscribe();

    const request = http.expectOne(`${environment.services.messages}/messages`);
    expect(request.request.method).toBe('POST');
    expect(JSON.parse(JSON.stringify(request.request.body))).toEqual({
      chat: { id: 'chat-1' },
      text: 'hello',
    });
    expect(request.request.headers.get(environment.security.header)).toBe('user-1');
    request.flush(message('message-1', 'hello'));
  });
});
