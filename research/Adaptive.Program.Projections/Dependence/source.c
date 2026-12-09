extern void emit(int);
int dependent(int input) {
  int sample = input + 1;
  int literal = 17;
  if (sample > 0) {
    emit(sample);
  }
  return 0;
}
int independent(int input) {
  int sample = input + 1;
  int literal = 17;
  if (sample > 0) {
    emit(literal);
  }
  return 0;
}
