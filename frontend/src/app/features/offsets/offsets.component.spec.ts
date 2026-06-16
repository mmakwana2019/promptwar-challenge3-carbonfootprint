import { TestBed, ComponentFixture } from '@angular/core/testing';
import { OffsetsComponent } from './offsets.component';
import { CarbonService } from '../../core/carbon.service';
import { OffsetProject } from '../../models/carbon.models';

describe('OffsetsComponent', () => {
  let component: OffsetsComponent;
  let fixture: ComponentFixture<OffsetsComponent>;
  let carbonService: CarbonService;

  beforeEach(async () => {
    localStorage.clear();
    await TestBed.configureTestingModule({
      imports: [OffsetsComponent],
      providers: [CarbonService]
    }).compileComponents();

    carbonService = TestBed.inject(CarbonService);
    carbonService.loginWithGoogle();
    
    fixture = TestBed.createComponent(OffsetsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => {
    localStorage.clear();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should select first project on initialization', () => {
    const list = carbonService.offsets();
    expect(component.selectedProject()).toEqual(list[0]);
  });

  it('should filter projects correctly', () => {
    component.setFilter('reforestation');
    expect(component.selectedFilter()).toBe('reforestation');
    expect(component.filteredProjects().every(p => p.type === 'reforestation')).toBeTrue();

    const filteredList = component.filteredProjects();
    expect(component.selectedProject()).toEqual(filteredList[0]);

    component.setFilter('non-existent-type');
    expect(component.filteredProjects()).toEqual([]);
    expect(component.selectedProject()).toBeNull();
  });

  it('should select active project on click', () => {
    const list = carbonService.offsets();
    component.selectProject(list[1]);
    expect(component.selectedProject()).toEqual(list[1]);
  });
});
