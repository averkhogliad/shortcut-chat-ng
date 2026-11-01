import { BehaviorSubject, filter, first, of } from 'rxjs';
import { Principal } from '../app/security/data';
import { SecurityService } from '../app/security/security.service';
import { UserService } from '../app/service/user.service';
import { ChatService } from '../app/service/chat.service';
import { User } from '../app/model/user';
import { Chat, Message } from '../app/model/chat';
import { Ref } from '../app/model/base';
import { Slice } from '../app/model/paging';

export function user(id = 'user-1', email = 'a@a.com', name = 'Alice'): User {
  const result = new User();
  result.id = id;
  result.email = email;
  result.name = name;
  return result;
}

export function chat(id = 'chat-1', name = 'General'): Chat {
  const result = new Chat();
  result.id = id;
  result.name = name;
  return result;
}

export function message(id = 'message-1', text = 'hello', authorId = 'user-1'): Message {
  const result = new Message();
  result.id = id;
  result.chat = new Ref('chat-1');
  result.author = new Ref(authorId);
  result.text = text;
  result.createdAt = new Date('2026-01-01T00:00:00Z');
  return result;
}

export function slice<E>(data: Array<E>, next: string | null = null): Slice<E> {
  return new Slice(data, next);
}

export class FakeSecurityService implements SecurityService {

  readonly principal$ = new BehaviorSubject<Principal | null | undefined>(undefined);

  readonly authenticate = jasmine.createSpy('authenticate')
    .and.callFake((principal: Principal) => {
      this.principal$.next(principal);
      return of(principal);
    });

  readonly clear = jasmine.createSpy('clear')
    .and.callFake(() => {
      this.principal$.next(null);
      return of(true);
    });

  readonly current = jasmine.createSpy('current')
    .and.callFake(() => this.principal$.pipe(
      filter((it): it is Principal | null => it !== undefined),
      first()));

  readonly observe = jasmine.createSpy('observe')
    .and.callFake(() => this.principal$.pipe(
      filter((it): it is Principal | null => it !== undefined)));

  setPrincipal(principal: Principal | null): void {
    this.principal$.next(principal);
  }
}

export class FakeUserService implements UserService {

  readonly findById = jasmine.createSpy('findById')
    .and.returnValue(of(user()));

  readonly findByEmail = jasmine.createSpy('findByEmail')
    .and.returnValue(of(user()));

  readonly create = jasmine.createSpy('create')
    .and.callFake((value: User) => of(value));
}

export class FakeChatService implements ChatService {

  readonly list = jasmine.createSpy('list')
    .and.returnValue(of(slice<Chat>([], '')));

  readonly details = jasmine.createSpy('details')
    .and.returnValue(of(chat()));

  readonly create = jasmine.createSpy('create')
    .and.callFake(() => {
      throw new Error('Not implemented');
    });

  readonly messages = jasmine.createSpy('messages')
    .and.returnValue(of(slice<Message>([], '')));

  readonly sendMessage = jasmine.createSpy('sendMessage')
    .and.callFake((chatId: string, text: string) => of(message('message-new', text)));
}

const realEventSource: unknown = typeof window !== 'undefined' ? window.EventSource : undefined;

export class FakeEventSource {

  static instances: Array<FakeEventSource> = [];

  static reset(): void {
    FakeEventSource.instances = [];
  }

  static latest(): FakeEventSource {
    const result = FakeEventSource.instances[FakeEventSource.instances.length - 1];
    if (!result) {
      throw new Error('No FakeEventSource instance was created');
    }
    return result;
  }

  readonly listeners = new Map<string, Array<(event: any) => void>>();
  closed = false;

  constructor(readonly url: string) {
    FakeEventSource.instances.push(this);
  }

  addEventListener(type: string, listener: (event: any) => void): void {
    const listeners = this.listeners.get(type) ?? [];
    listeners.push(listener);
    this.listeners.set(type, listeners);
  }

  close(): void {
    this.closed = true;
  }

  emit(type: string, event: any): void {
    (this.listeners.get(type) ?? []).forEach(listener => listener(event));
  }
}

export function installFakeEventSource(): void {
  FakeEventSource.reset();
  (window as unknown as { EventSource: unknown }).EventSource = FakeEventSource;
}

export function restoreEventSource(): void {
  (window as unknown as { EventSource: unknown }).EventSource = realEventSource;
}
