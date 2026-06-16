import { Component, inject, Signal, computed, WritableSignal, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { CarbonService } from '../../core/carbon.service';
import { AIRecommendationAction } from '../../models/carbon.models';

@Component({
  selector: 'app-advisor',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './advisor.component.html',
  styleUrls: ['./advisor.component.css']
})
export class AdvisorComponent {
  carbonService = inject(CarbonService);

  // Component UI States
  isRegenerating = signal(false);

  // Computed listings
  activeRecommendations = computed(() => {
    const recs = this.carbonService.recommendations();
    if (!recs) return [];
    
    // Return only actions that haven't been accepted yet
    return recs.actions.filter(a => !recs.acceptedActions.includes(a.action));
  });

  acceptedRecommendations = computed(() => {
    const recs = this.carbonService.recommendations();
    if (!recs) return [];
    
    return recs.actions.filter(a => recs.acceptedActions.includes(a.action));
  });

  getCategoryIcon(category: string): string {
    switch (category) {
      case 'transport': return 'directions_car';
      case 'energy': return 'bolt';
      case 'diet': return 'restaurant';
      case 'shopping': return 'shopping_bag';
      case 'travel': return 'flight';
      default: return 'nature_people';
    }
  }

  acceptAction(action: AIRecommendationAction) {
    this.carbonService.acceptRecommendation(action.action);
  }

  rejectAction(action: AIRecommendationAction) {
    this.carbonService.rejectRecommendation(action.action);
  }

  regenerateSuggestions() {
    this.isRegenerating.set(true);
    // Simulate Gemini processing
    setTimeout(() => {
      this.carbonService.requestGeminiRecommendations();
      this.isRegenerating.set(false);
    }, 1500);
  }
}
