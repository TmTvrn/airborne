// makeSound() → { on(event, world), draw(world, dt), wake() }. Silent stand-in. `wake` is called on the first click.
export const makeSound = () => ({ on() {}, draw() {}, wake() {} });
