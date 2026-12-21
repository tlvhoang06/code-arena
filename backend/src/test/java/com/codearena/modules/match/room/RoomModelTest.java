package com.codearena.modules.match.room;

import com.codearena.modules.match.entity.MatchMode;
import com.codearena.modules.match.entity.PrivateRoomKick;
import com.codearena.modules.match.entity.RoomMode;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

/** Small value types of the Private Room model. */
class RoomModelTest {

    @Test
    void roomModeMapsToTheMatchModeOfItsMatch() {
        // api-contract 7.3.1: SOLO → PRIVATE_ROOM, TURN_BASED → TURN_BASED.
        assertThat(RoomMode.SOLO.matchMode()).isEqualTo(MatchMode.PRIVATE_ROOM);
        assertThat(RoomMode.TURN_BASED.matchMode()).isEqualTo(MatchMode.TURN_BASED);
    }

    @Test
    void kickKeyIsAValueOfRoomAndUser() {
        PrivateRoomKick.Key key = new PrivateRoomKick.Key(7L, 2L);

        assertThat(key).isEqualTo(new PrivateRoomKick.Key(7L, 2L))
                .hasSameHashCodeAs(new PrivateRoomKick.Key(7L, 2L))
                .isEqualTo(key)
                .isNotEqualTo(new PrivateRoomKick.Key(7L, 3L))
                .isNotEqualTo(new PrivateRoomKick.Key(8L, 2L))
                .isNotEqualTo("7:2")
                .isNotEqualTo(null);
    }
}
