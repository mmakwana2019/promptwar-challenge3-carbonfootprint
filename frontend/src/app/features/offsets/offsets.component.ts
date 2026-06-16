import { Component, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { CarbonService } from '../../core/carbon.service';
import { OffsetProject } from '../../models/carbon.models';

@Component({
  selector: 'app-offsets',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './offsets.component.html',
  styleUrls: ['./offsets.component.css']
})
export class OffsetsComponent {
  carbonService = inject(CarbonService);

  // Offset states
  selectedFilter = signal<string>('all');
  selectedProject = signal<OffsetProject | null>(null);

  constructor() {
    // Select first project as default active on map
    const list = this.carbonService.offsets();
    if (list.length > 0) {
      this.selectedProject.set(list[0]);
    }
  }

  // Filter listings
  filteredProjects = computed(() => {
    const list = this.carbonService.offsets();
    const filter = this.selectedFilter();
    if (filter === 'all') return list;
    return list.filter(p => p.type === filter);
  });

  setFilter(filter: string) {
    this.selectedFilter.set(filter);
    const list = this.filteredProjects();
    if (list.length > 0) {
      this.selectedProject.set(list[0]);
    } else {
      this.selectedProject.set(null);
    }
  }

  selectProject(project: OffsetProject) {
    this.selectedProject.set(project);
  }
}
