import { Component, inject, Signal } from '@angular/core';
import { Router, RouterLink, RouterOutlet } from '@angular/router';
import { Principal } from './security/data';
import { SECURITY_SERVICE, SecurityService } from './security/security.service';
import { toSignal } from '@angular/core/rxjs-interop';
import { AUTH_SERVICE, AuthService } from './service/auth.service';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink],
  templateUrl: './app.component.html',
  styleUrl: './app.component.scss',
})
export class AppComponent {
  private readonly router: Router = inject(Router);
  private readonly authService: AuthService = inject(AUTH_SERVICE);
  private readonly securityService: SecurityService = inject(SECURITY_SERVICE);

  readonly currentPrincipal: Signal<Principal | null | undefined> = toSignal(
    this.securityService.observe(),
  );

  logout() {
    this.authService.signOut().subscribe(() => this.router.navigateByUrl('/'));
  }
}
