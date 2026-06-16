import { Component, inject, computed, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { CarbonService } from '../../core/carbon.service';
import { Challenge } from '../../models/carbon.models';

@Component({
  selector: 'app-community',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './community.component.html',
  styleUrls: ['./community.component.css']
})
export class CommunityComponent {
  carbonService = inject(CarbonService);

  // Community States
  joinedChallenges = signal<string[]>(['ch-1']); // default joined first challenge
  
  // Leaderboard lists
  leaderboard = signal([
    { rank: 1, name: 'EcoWarrior99', reduction: 142.5, badges: ['pioneer', 'streak'] },
    { rank: 2, name: 'CarbonSlayer', reduction: 120.0, badges: ['pioneer', 'solar'] },
    { rank: 3, name: 'Alex Green', reduction: 98.2, isUser: true, badges: ['pioneer'] }, // User profile
    { rank: 4, name: 'GreenCommuter', reduction: 85.0, badges: [] },
    { rank: 5, name: 'ZeroWasteFam', reduction: 74.3, badges: [] }
  ]);

  // Badge list definition
  badges = computed(() => {
    const list = [];
    const entries = this.carbonService.entries();
    const recs = this.carbonService.recommendations();
    const entry = this.carbonService.recentEntry();

    // 1. Pioneer Badge
    if (entries.length > 0) {
      list.push({
        id: 'pioneer',
        name: 'Eco Pioneer',
        desc: 'Entered first carbon calculation log',
        icon: 'explore',
        unlocked: true
      });
    } else {
      list.push({
        id: 'pioneer',
        name: 'Eco Pioneer',
        desc: 'Log carbon to unlock',
        icon: 'explore',
        unlocked: false
      });
    }

    // 2. Scholar Badge
    if (recs && recs.acceptedActions.length > 0) {
      list.push({
        id: 'scholar',
        name: 'Gemini Scholar',
        desc: 'Accepted your first AI recommended action',
        icon: 'school',
        unlocked: true
      });
    } else {
      list.push({
        id: 'scholar',
        name: 'Gemini Scholar',
        desc: 'Accept an AI suggestion to unlock',
        icon: 'school',
        unlocked: false
      });
    }

    // 3. Grid Master Badge
    if (entry && entry.energy.renewablePercent >= 50) {
      list.push({
        id: 'solar',
        name: 'Grid Master',
        desc: 'Achieved 50%+ renewable energy share',
        icon: 'solar_power',
        unlocked: true
      });
    } else {
      list.push({
        id: 'solar',
        name: 'Grid Master',
        desc: 'Achieve 50%+ green mix to unlock',
        icon: 'solar_power',
        unlocked: false
      });
    }

    // 4. Commute Hero Badge
    if (entry && (entry.transport.carType === 'electric' || entry.transport.carType === 'none')) {
      list.push({
        id: 'commuter',
        name: 'Zero Emission Wheels',
        desc: 'Logged carbon with EV or public transit settings',
        icon: 'pedal_bike',
        unlocked: true
      });
    } else {
      list.push({
        id: 'commuter',
        name: 'Zero Emission Wheels',
        desc: 'Configure EV or No Car to unlock',
        icon: 'pedal_bike',
        unlocked: false
      });
    }

    return list;
  });

  joinChallenge(challenge: Challenge) {
    const joined = this.joinedChallenges();
    if (joined.includes(challenge.challengeId)) {
      this.joinedChallenges.set(joined.filter(id => id !== challenge.challengeId));
    } else {
      this.joinedChallenges.set([...joined, challenge.challengeId]);
      this.carbonService.joinChallenge(challenge.challengeId);
    }
  }

  isJoined(challengeId: string): boolean {
    return this.joinedChallenges().includes(challengeId);
  }
}
