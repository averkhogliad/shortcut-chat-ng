import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';

import { TestPageComponent } from './test-page.component';
import { CHAT_SERVICE } from '../../service/chat.service';
import { SECURITY_SERVICE } from '../../security/security.service';
import { Principal } from '../../security/data';
import {
  FakeChatService,
  FakeEventSource,
  FakeSecurityService,
  chat,
  installFakeEventSource,
  message,
  restoreEventSource,
  slice,
} from '../../../testing/fakes';

describe('TestPageComponent', () => {
  let fixture: ComponentFixture<TestPageComponent>;
  let component: TestPageComponent;
  let chatService: FakeChatService;
  let securityService: FakeSecurityService;

  beforeEach(async () => {
    installFakeEventSource();
    chatService = new FakeChatService();
    securityService = new FakeSecurityService();
    securityService.setPrincipal(new Principal('user-1', 'a@a.com'));

    await TestBed.configureTestingModule({
      imports: [TestPageComponent],
      providers: [
        { provide: CHAT_SERVICE, useValue: chatService },
        { provide: SECURITY_SERVICE, useValue: securityService },
      ],
    }).compileComponents();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    restoreEventSource();
  });

  function createComponent(): void {
    fixture = TestBed.createComponent(TestPageComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }

  function emit(payload: unknown): void {
    emitRaw(JSON.stringify(payload));
  }

  function emitRaw(data: string): void {
    FakeEventSource.latest().emit('message', {
      preventDefault: () => undefined,
      data,
    });
  }

  function text(): string {
    return (fixture.nativeElement as HTMLElement).textContent ?? '';
  }

  it('loads chats, current chat and messages on start', () => {
    chatService.list.mockReturnValue(of(slice([chat('chat-1', 'General')])));
    chatService.details.mockReturnValue(of(chat('chat-1', 'General')));
    chatService.messages.mockReturnValue(of(slice([message('message-1', 'hello', 'user-2')])));

    createComponent();

    expect(chatService.list).toHaveBeenCalledWith(undefined);
    expect(component.chats().map((it) => it.name)).toEqual(['General']);
    expect(component.messages().map((it) => it.text)).toEqual(['hello']);
    expect(text()).toContain('Chat #chat-1 - General');
  });

  it('does not keep the chat list loading after messages are loaded', () => {
    createComponent();

    expect(component.loading()).toBe(false);
  });

  it('loads the next page of chats by the returned cursor', () => {
    chatService.list
      .mockReturnValueOnce(of(slice([chat('chat-1', 'General')], 'chat-1')))
      .mockReturnValueOnce(of(slice([chat('chat-2', 'Team')])));

    createComponent();
    expect(component.hasMore()).toBe(true);

    component.loadNextChat();

    expect(chatService.list).toHaveBeenCalledWith('chat-1');
    expect(component.chats().map((it) => it.name)).toEqual(['General', 'Team']);
    expect(component.hasMore()).toBe(false);
  });

  it('stops loading when the chat list request fails', () => {
    vi.spyOn(window, 'alert').mockImplementation(() => undefined);
    chatService.list.mockReturnValue(throwError(() => new Error('chat list failed')));

    createComponent();

    expect(component.loading()).toBe(false);
    expect(window.alert).toHaveBeenCalled();
  });

  it('subscribes to notifications for the current user', () => {
    createComponent();

    expect(FakeEventSource.latest().url).toContain('userId=');
    expect(FakeEventSource.latest().url).toContain('/subscribe');
  });

  it('adds a created chat from notifications and ignores duplicates', () => {
    createComponent();

    emit([{ '@type': 'ChatCreated', id: 'chat-2', name: 'New chat' }]);
    emit([{ '@type': 'ChatCreated', id: 'chat-2', name: 'New chat' }]);

    expect(component.chats().map((it) => it.name)).toEqual(['New chat']);
  });

  it('adds a published message from notifications and ignores duplicates', () => {
    createComponent();

    emit([
      { '@type': 'MessagePublished', id: 'message-2', text: 'live', author: { id: 'user-2' } },
    ]);
    emit([
      { '@type': 'MessagePublished', id: 'message-2', text: 'live', author: { id: 'user-2' } },
    ]);

    expect(component.messages().map((it) => it.text)).toEqual(['live']);
  });

  it('ignores malformed notification payloads without failing', () => {
    createComponent();

    expect(() => emitRaw('not-json')).not.toThrow();
    expect(component.chats()).toEqual([]);
    expect(component.messages()).toEqual([]);
  });

  it('ignores notification payloads that are not arrays', () => {
    createComponent();

    emit({ '@type': 'ChatCreated', id: 'chat-2', name: 'New chat' });

    expect(component.chats()).toEqual([]);
    expect(component.messages()).toEqual([]);
  });

  it('closes the notification stream on error', () => {
    createComponent();
    const source = FakeEventSource.latest();

    source.emit('error', { preventDefault: () => undefined });

    expect(source.closed).toBe(true);
  });

  it('closes the notification stream on destroy', () => {
    createComponent();
    const source = FakeEventSource.latest();

    fixture.destroy();

    expect(source.closed).toBe(true);
  });

  it('sends a message and appends the server response', () => {
    createComponent();

    component.sendMessage('hello');

    const args = chatService.sendMessage.mock.calls[chatService.sendMessage.mock.calls.length - 1];
    expect(args[0]).toEqual(expect.any(String));
    expect(args[1]).toBe('hello');
    expect(component.messages().map((it) => it.text)).toEqual(['hello']);
  });

  it('does not send an empty or whitespace-only message', () => {
    createComponent();
    chatService.sendMessage.mockClear();

    const textarea = (fixture.nativeElement as HTMLElement).querySelector(
      'textarea',
    ) as HTMLTextAreaElement;
    const sendButton = (fixture.nativeElement as HTMLElement).querySelector(
      'button',
    ) as HTMLButtonElement;

    textarea.value = '';
    sendButton.click();
    textarea.value = '   ';
    sendButton.click();

    expect(chatService.sendMessage).not.toHaveBeenCalled();
  });
});
