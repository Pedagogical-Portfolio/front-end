export interface BirthdayPerson {
  id: string
  name: string
  dateOfBirth: string
}

// Calcula por mês/dia da string, não new Date(): data de nascimento não deve andar com o fuso.
function daysUntilNextBirthday(dateOfBirth: string, today: Date): number {
  const [, month, day] = dateOfBirth.split('-').map(Number)
  const todayMidnight = new Date(today.getFullYear(), today.getMonth(), today.getDate())
  let next = new Date(todayMidnight.getFullYear(), month - 1, day)
  if (next < todayMidnight) {
    next = new Date(todayMidnight.getFullYear() + 1, month - 1, day)
  }
  return Math.round((next.getTime() - todayMidnight.getTime()) / (1000 * 60 * 60 * 24))
}

export function findBirthdaysToday<T extends BirthdayPerson>(people: T[], today = new Date()): T[] {
  return people.filter((person) => daysUntilNextBirthday(person.dateOfBirth, today) === 0)
}

export function findBirthdaysThisWeek<T extends BirthdayPerson>(
  people: T[],
  today = new Date(),
): T[] {
  return people.filter((person) => {
    const days = daysUntilNextBirthday(person.dateOfBirth, today)
    return days > 0 && days <= 7
  })
}
