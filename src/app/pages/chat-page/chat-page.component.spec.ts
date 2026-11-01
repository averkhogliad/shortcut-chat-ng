import { ComponentFixture, fakeAsync, TestBed, tick } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';

import { ChatPageComponent } from './chat-page.component';
import { CHAT_SERVICE } from '../../service/chat.service';
import { FakeChatService, chat, slice } from '../../../testing/fakes';

describe('ChatPageComponent', () => {
  let fixture: ComponentFixture<ChatPageComponent>;
  let component: ChatPageComponent;
  let chatService: FakeChatService;

  beforeEach(async () => {
    chatService = new FakeChatService();

    await TestBed.configureTestingModule({
      imports: [ChatPageComponent],
      providers: [
        provideRouter([]),
        provideNoopAnimations(),
        { provide: CHAT_SERVICE, useValue: chatService }
      ]
    }).compileComponents();
  });

  function createComponent(): void {
    fixture = TestBed.createComponent(ChatPageComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }

  function text(): string {
    return (fixture.nativeElement as HTMLElement).textContent ?? '';
  }

  function nextControl(): HTMLElement | undefined {
    return Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('div'))
      .find(it => it.textContent?.trim() === 'Next') as HTMLElement | undefined;
  }

  it('loads the first page of chats', fakeAsync(() => {
    chatService.list.and.returnValue(of(slice([chat('chat-1', 'General'), chat('chat-2', 'Team')])));

    createComponent();
    tick(500);

    expect(chatService.list).toHaveBeenCalledWith();
    expect(component.chats()?.map(it => it.name)).toEqual(['General', 'Team']);
    expect(component.hasMore()).toBeFalse();
  }));

  it('shows loading while the page request is in flight', fakeAsync(() => {
    createComponent();

    expect(component.loading()).toBeTrue();

    tick(500);

    expect(component.loading()).toBeFalse();
  }));

  it('renders an empty list without a next control', fakeAsync(() => {
    chatService.list.and.returnValue(of(slice([])));

    createComponent();
    tick(500);
    fixture.detectChanges();

    expect(component.chats()).toEqual([]);
    expect(nextControl()).toBeUndefined();
  }));

  it('loads the next page by the returned cursor', fakeAsync(() => {
    chatService.list.and.returnValues(
      of(slice([chat('chat-1', 'General')], 'chat-1')),
      of(slice([chat('chat-2', 'Team')]))
    );

    createComponent();
    tick(500);
    fixture.detectChanges();

    expect(component.hasMore()).toBeTrue();
    const next = nextControl();
    expect(next).toBeDefined();

    next!.click();
    tick(500);
    fixture.detectChanges();

    expect(chatService.list).toHaveBeenCalledWith('chat-1');
    expect(component.chats()?.map(it => it.name)).toEqual(['General', 'Team']);
    expect(component.hasMore()).toBeFalse();
    expect(nextControl()).toBeUndefined();
  }));

  it('exposes the selected chat id from the route input', fakeAsync(() => {
    createComponent();
    tick(500);

    fixture.componentRef.setInput('chatId', 'chat-9');

    expect(component.currentChat()).toBe('chat-9');
  }));
});
