import { TestBed, ComponentFixture } from '@angular/core/testing';
import { AppComponent } from './app.component';
import { CarbonService } from './core/carbon.service';
import { provideRouter } from '@angular/router';

describe('AppComponent', () => {
  let component: AppComponent;
  let fixture: ComponentFixture<AppComponent>;
  let carbonService: CarbonService;

  beforeEach(async () => {
    localStorage.clear();
    await TestBed.configureTestingModule({
      imports: [AppComponent],
      providers: [
        CarbonService,
        provideRouter([])
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(AppComponent);
    component = fixture.componentInstance;
    carbonService = TestBed.inject(CarbonService);
    fixture.detectChanges();
  });

  afterEach(() => {
    localStorage.clear();
  });

  it('should create the app', () => {
    expect(component).toBeTruthy();
  });

  it('should render brand name in login header when unauthenticated', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('.login-header h2')?.textContent).toContain('Antigravity Carbon');
  });

  it('should show error if email is empty on login', () => {
    component.email = '';
    component.handleLogin();
    expect(component.errorMessage).toBe('Please enter an email address.');
  });

  it('should call loginWithEmail when email is entered', () => {
    const loginSpy = spyOn(carbonService, 'loginWithEmail').and.callThrough();
    component.email = 'test@example.com';
    component.handleLogin();
    expect(loginSpy).toHaveBeenCalledWith('test@example.com');
    expect(component.email).toBe('');
    expect(component.password).toBe('');
  });

  it('should call loginWithGoogle on google login', () => {
    const googleLoginSpy = spyOn(carbonService, 'loginWithGoogle').and.callThrough();
    component.handleGoogleLogin();
    expect(googleLoginSpy).toHaveBeenCalled();
  });

  it('should call logout on logout', () => {
    const logoutSpy = spyOn(carbonService, 'logout').and.callThrough();
    component.handleLogout();
    expect(logoutSpy).toHaveBeenCalled();
  });
});
