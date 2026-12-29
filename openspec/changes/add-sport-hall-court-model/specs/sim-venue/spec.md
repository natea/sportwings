## ADDED Requirements

### Requirement: A sim can ask for an indoor hall
A sim whose environment has `"venue": "hall"`, a wood surface, court lines and a hoop SHALL be shown inside a sports hall with both halves of the court and a hoop at each end. Any other sim SHALL be shown as before.

#### Scenario: Jump shot
- **WHEN** the basketball jump shot is opened
- **THEN** the athlete, the court lines and both hoops are inside a hall, and the ball still drops through the rim at the same place and time

#### Scenario: Sim without a venue
- **WHEN** the tennis serve is opened
- **THEN** its scene is the same as before this change

### Requirement: The hall model is an upgrade, not a dependency
The screen SHALL show a hall drawn in code as soon as the sim opens. The hall model SHALL load afterwards and replace the drawn building when it arrives. If the model cannot be loaded, the drawn hall SHALL stay and no error SHALL be shown to the viewer.

#### Scenario: Slow connection
- **WHEN** the sim opens and the model has not finished loading
- **THEN** the shot plays in the drawn hall

#### Scenario: Model arrives
- **WHEN** the model finishes loading
- **THEN** its building replaces the drawn walls and roof, and the floor reflects the new room

#### Scenario: Model missing
- **WHEN** the model file returns an error
- **THEN** the drawn hall stays and the shot plays normally

### Requirement: The court stays Sportswing's own
The hall model SHALL contribute only its building. The floor lines, the painted lane and both hoops SHALL be the app's own, at real court size, and no third-party logo SHALL appear in the scene.

#### Scenario: Court size
- **WHEN** the hall model is shown
- **THEN** the free-throw line is 4.19 m from the rim centre along the floor and the rim is 3.05 m high

#### Scenario: Logos
- **WHEN** the scene is viewed from any camera
- **THEN** no NBA or Spalding logo is visible

### Requirement: Works without a connection
The hall model SHALL be part of the offline kit, so a copy saved to the Home Screen shows it with no connection.

#### Scenario: Offline
- **WHEN** the saved app is opened with no connection and the jump shot is opened
- **THEN** the hall model is shown

### Requirement: Licensed and credited
The hall model SHALL be added to the repo only after its license allows serving it from a public site, and it SHALL be listed in `THIRD_PARTY_NOTICES.md` with its author, source and license.

#### Scenario: Credits
- **WHEN** the model file is in the repo
- **THEN** `THIRD_PARTY_NOTICES.md` names its author, where it came from and its license
