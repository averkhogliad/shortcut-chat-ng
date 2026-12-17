import { ComponentFixture, TestBed } from '@angular/core/testing';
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
      providers: [provideRouter([]), { provide: CHAT_SERVICE, useValue: chatService }],
    }).compileComponents();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  function createComponent(): void {
    vi.useFakeTimers();
    fixture = TestBed.createComponent(ChatPageComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }

  function text(): string {
    return (fixture.nativeElement as HTMLElement).textContent ?? '';
  }

  function nextControl(): HTMLElement | undefined {
    const controls = Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll('div'),
    ).filter((it) => it.textContent?.trim() === 'Next');
    return controls[controls.length - 1] as HTMLElement | undefined;
  }

  it('loads the first page of chats', () => {
    chatService.list.mockReturnValue(
      of(slice([chat('chat-1', 'General'), chat('chat-2', 'Team')])),
    );

    createComponent();
    vi.advanceTimersByTime(500);

    expect(chatService.list).toHaveBeenCalledWith();
    expect(component.chats()?.map((it) => it.name)).toEqual(['General', 'Team']);
    expect(component.hasMore()).toBe(false);
  });

  it('shows loading while the page request is in flight', () => {
    createComponent();

    expect(component.loading()).toBe(true);

    vi.advanceTimersByTime(500);

    expect(component.loading()).toBe(false);
  });

  it('renders an empty list without a next control', () => {
    chatService.list.mockReturnValue(of(slice([])));

    createComponent();
    vi.advanceTimersByTime(500);
    fixture.detectChanges();

    expect(component.chats()).toEqual([]);
    expect(nextControl()).toBeUndefined();
  });

  it('loads the next page by the returned cursor', () => {
    chatService.list
      .mockReturnValueOnce(of(slice([chat('chat-1', 'General')], 'chat-1')))
      .mockReturnValueOnce(of(slice([chat('chat-2', 'Team')])));

    createComponent();
    vi.advanceTimersByTime(500);
    fixture.detectChanges();

    expect(component.hasMore()).toBe(true);
    const next = nextControl();
    expect(next).toBeDefined();

    next!.click();
    vi.advanceTimersByTime(500);
    fixture.detectChanges();

    expect(chatService.list).toHaveBeenCalledWith('chat-1');
    expect(component.chats()?.map((it) => it.name)).toEqual(['General', 'Team']);
    expect(component.hasMore()).toBe(false);
    expect(nextControl()).toBeUndefined();
  });

  it('exposes the selected chat id from the route input', () => {
    createComponent();
    vi.advanceTimersByTime(500);

    fixture.componentRef.setInput('chatId', 'chat-9');

    expect(component.currentChat()).toBe('chat-9');
  });
});
