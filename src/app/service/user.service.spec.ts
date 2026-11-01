import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';

import { USER_SERVICE, UserService, UserServiceImpl } from './user.service';
import { environment } from '../../environments/environment';
import { User } from '../model/user';
import { user } from '../../testing/fakes';

describe('UserServiceImpl', () => {
  let service: UserService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        { provide: USER_SERVICE, useClass: UserServiceImpl },
        provideHttpClient(),
        provideHttpClientTesting()
      ]
    });

    service = TestBed.inject(USER_SERVICE);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
  });

  it('loads a user by id', () => {
    service.findById('user-1').subscribe();

    const request = http.expectOne(`${environment.services.users}/users/user-1`);
    expect(request.request.method).toBe('GET');
    request.flush(user('user-1'));
  });

  it('loads a user by email', () => {
    service.findByEmail('a@a.com').subscribe();

    const request = http.expectOne(it =>
      it.url === `${environment.services.users}/users/by-email`
      && it.params.get('email') === 'a@a.com');
    expect(request.request.method).toBe('GET');
    request.flush(user());
  });

  it('creates a user', () => {
    const created = new User();
    created.email = 'new@a.com';
    created.name = 'New';

    service.create(created).subscribe();

    const request = http.expectOne(`${environment.services.users}/users`);
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual(created);
    request.flush(user('user-new', 'new@a.com', 'New'));
  });
});
