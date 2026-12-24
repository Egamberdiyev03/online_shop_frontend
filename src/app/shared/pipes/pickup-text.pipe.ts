import { Pipe, PipeTransform } from '@angular/core';
import { PICKUP_LABEL } from '../../core/utils/pickup.utils';

/** Serverda saqlanadigan olib ketish belgisini ekranda inglizcha so'zsiz ko'rsatadi. Belgining o'zi o'zgarmaydi */
@Pipe({ name: 'pickupText', standalone: true })
export class PickupTextPipe implements PipeTransform {
  transform(text: string | null | undefined): string {
    return (text ?? '').replace(PICKUP_LABEL, 'Filialdan olib ketish');
  }
}
