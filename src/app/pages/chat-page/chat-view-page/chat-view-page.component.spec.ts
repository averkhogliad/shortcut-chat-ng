import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { of } from 'rxjs';

import { ChatViewPageComponent } from './chat-view-page.component';
import { ChatPageComponent } from '../chat-page.component';
import { CHAT_SERVICE } from '../../../service/chat.service';
import { Chat } from '../../../model/chat';
import { FakeChatService, chat } from '../../../../testing/fakes';

describe('ChatViewPageComponent', () => {
  let fixture: ComponentFixture<ChatViewPageComponent>;
  let component: ChatViewPageComponent;
  let chatService: FakeChatService;
  let parent: { chatId: string | undefined };

  beforeEach(async () => {
    chatService = new FakeChatService();
    parent = { chatId: undefined };

    await TestBed.configureTestingModule({
      imports: [ChatViewPageComponent],
      providers: [
        provideNoopAnimations(),
        { provide: ChatPageComponent, useValue: parent },
        { provide: CHAT_SERVICE, useValue: chatService }
      ]
    }).compileComponents();
  });

  function createComponent(chatId: string): void {
    fixture = TestBed.createComponent(ChatViewPageComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('chatId', chatId);
    fixture.detectChanges();
  }

  it('loads chat details for the route chat id', () => {
    chatService.details.and.returnValue(of(chat('chat-1', 'General')));

    createComponent('chat-1');

    expect(chatService.details).toHaveBeenCalledWith('chat-1');
    expect((component.currentChat() as Chat).id).toBe('chat-1');
  });

  it('renders the chat header', () => {
    chatService.details.and.returnValue(of(chat('chat-1', 'General')));

    createComponent('chat-1');

    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Chat #chat-1');
  });

  it('passes the route chat id to the parent page', () => {
    createComponent('chat-7');

    expect(parent.chatId).toBe('chat-7');
  });
});
